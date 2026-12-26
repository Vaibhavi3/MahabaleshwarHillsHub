from typing import Optional
import re

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas
from app.utils.auth import get_current_admin_user, get_current_user_optional
from app.utils.email import send_email
from app.utils.notifications import notify
from app.utils.style_finder import classify_vibe, VIBE_LABELS
from sqlalchemy import or_, func, cast, String
from datetime import datetime, timedelta, timezone
from typing import Optional

router = APIRouter()

# Must match PRICE_BUCKETS in frontend/src/pages/Products.js - these are the
# same four price-bucket boundaries, applied server-side now instead of
# client-side so a bucket filter no longer requires the whole catalogue to
# already be sitting in the browser.
PRICE_BUCKET_FILTERS = {
    "under-500": lambda c: c < 500,
    "500-1000": lambda c: (c >= 500) & (c <= 1000),
    "1000-1500": lambda c: (c > 1000) & (c <= 1500),
    "above-1500": lambda c: c > 1500,
}


def _primary_color(color_str):
    """Same rule as the frontend's primaryColor() - the part of the colour
    string before any comma, ampersand or slash - so a colour filter chip
    and the family it matches never disagree."""
    if not color_str:
        return ""
    return re.split(r"[,&/]", color_str)[0].strip()


@router.get("/products", response_model=list[schemas.ProductResponse])
def get_products(
    response: Response,
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=500),
    category: str = Query(None),
    subcategory: str = Query(None),
    group: bool = Query(False, description="Return one product per parent SKU (first colour variant)"),
):
    """Get all products with optional filtering"""
    query = db.query(models.Product)

    if category:
        query = query.filter(models.Product.category == category)
    if subcategory:
        query = query.filter(models.Product.subcategory == subcategory)
    if group:
        query = query.filter(models.Product.id.in_(_first_variant_ids(db, category, subcategory)))

    # Short, public cache: the catalog barely changes minute to minute, and
    # this is the single most-requested endpoint on every page load - a
    # 30s cache means repeat navigations within that window are served
    # from the browser instead of round-tripping to a possibly cold backend.
    response.headers["Cache-Control"] = "public, max-age=30"
    return query.order_by(models.Product.id).offset(skip).limit(limit).all()


def _first_variant_ids(db: Session, category=None, subcategory=None):
    family = func.coalesce(models.Product.parent_sku, cast(models.Product.id, String))
    sub = db.query(func.min(models.Product.id)).group_by(family)
    if category:
        sub = sub.filter(models.Product.category == category)
    if subcategory:
        sub = sub.filter(models.Product.subcategory == subcategory)
    return sub


@router.get("/products/browse", response_model=schemas.ProductBrowseResponse)
def browse_products(
    response: Response,
    db: Session = Depends(get_db),
    category: str = Query(None),
    subcategory: str = Query(None),
    price_buckets: str = Query(None, description="Comma-separated bucket keys, e.g. under-500,above-1500"),
    colors: str = Query(None, description="Comma-separated primary colour names"),
    sort: str = Query("recommended"),
    skip: int = Query(0, ge=0),
    limit: int = Query(24, ge=1, le=100),
):
    """Paginated, filtered, server-sorted listing for the Products grid,
    inspired by how Myntra/Nykaa/Ajio page their catalogue instead of
    shipping it whole: the page used to fetch up to 500 rows and do every
    filter/sort/colour-grouping step in the browser. Now the browser only
    ever downloads one page of already-filtered, already-grouped results."""
    base = db.query(models.Product)
    if category:
        base = base.filter(models.Product.category == category)
    if subcategory:
        base = base.filter(models.Product.subcategory == subcategory)

    if price_buckets:
        keys = [k for k in price_buckets.split(",") if k in PRICE_BUCKET_FILTERS]
        if keys:
            base = base.filter(or_(*(PRICE_BUCKET_FILTERS[k](models.Product.price) for k in keys)))

    candidates = base.all()

    wanted_colors = {c.strip() for c in colors.split(",") if c.strip()} if colors else None
    if wanted_colors:
        candidates = [p for p in candidates if _primary_color(p.color) in wanted_colors]

    # One card per product family (parent SKU): the first match represents
    # it, so an active colour filter shows that colour's own photo.
    seen = set()
    representatives = []
    for p in candidates:
        key = p.parent_sku or str(p.id)
        if key in seen:
            continue
        seen.add(key)
        representatives.append(p)

    if sort == "price-asc":
        representatives.sort(key=lambda p: p.price)
    elif sort == "price-desc":
        representatives.sort(key=lambda p: -p.price)
    elif sort == "rating":
        representatives.sort(key=lambda p: -(p.rating or 0))
    elif sort == "newest":
        representatives.sort(key=lambda p: -p.id)
    else:
        representatives.sort(key=lambda p: p.id)

    page = representatives[skip:skip + limit]

    # How many colour variants each family has, independent of the active
    # price/colour filters - the grid's "N colours" caption, same rule the
    # page used to apply from its own full category fetch.
    family_expr = func.coalesce(models.Product.parent_sku, cast(models.Product.id, String))
    variant_count_query = db.query(family_expr, func.count(models.Product.id)).group_by(family_expr)
    if category:
        variant_count_query = variant_count_query.filter(models.Product.category == category)
    if subcategory:
        variant_count_query = variant_count_query.filter(models.Product.subcategory == subcategory)
    variant_counts = dict(variant_count_query.all())
    for p in page:
        p.variant_count = variant_counts.get(p.parent_sku or str(p.id), 1)

    response.headers["Cache-Control"] = "public, max-age=30"
    return {"items": page, "total": len(representatives)}


@router.get("/products/facets", response_model=schemas.ProductFacetsResponse)
def get_product_facets(
    response: Response,
    db: Session = Depends(get_db),
    category: str = Query(None),
    subcategory: str = Query(None),
):
    """Available colour filter chips + real counts for this category, before
    any price/colour filter is applied - so picking one colour never makes
    the others disappear from the list, matching the panel's old behaviour
    when it derived this from the full, unfiltered-by-colour fetch."""
    query = db.query(models.Product.color)
    if category:
        query = query.filter(models.Product.category == category)
    if subcategory:
        query = query.filter(models.Product.subcategory == subcategory)

    counts: dict[str, int] = {}
    for (color,) in query.all():
        name = _primary_color(color)
        if name:
            counts[name] = counts.get(name, 0) + 1

    response.headers["Cache-Control"] = "public, max-age=30"
    return {"colors": [{"name": k, "count": v} for k, v in sorted(counts.items())]}


@router.get("/products/bestsellers", response_model=list[schemas.ProductResponse])
def get_bestsellers(
    response: Response,
    db: Session = Depends(get_db),
    limit: int = Query(8, ge=1, le=50),
    category: str = Query(None),
):
    """Real bestsellers, inspired by Myntra/Nykaa/Ajio's "Bestseller" badge -
    ranked by actual units sold (summed across every colour variant of a
    product family, from non-cancelled orders), not just catalogue order.
    A family with no sales yet simply falls back to its rating, so a brand
    new catalogue still fills the section instead of showing nothing."""
    family = func.coalesce(models.Product.parent_sku, cast(models.Product.id, String))

    sold_by_family = dict(
        db.query(family, func.sum(models.OrderItem.quantity))
        .join(models.OrderItem, models.OrderItem.product_id == models.Product.id)
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .filter(models.Order.status != "cancelled")
        .group_by(family)
        .all()
    )

    representative_ids = _first_variant_ids(db, category)
    candidates = db.query(models.Product).filter(models.Product.id.in_(representative_ids)).all()

    def sort_key(product):
        family_key = product.parent_sku or str(product.id)
        return (-(sold_by_family.get(family_key, 0)), -(product.rating or 0))

    candidates.sort(key=sort_key)
    response.headers["Cache-Control"] = "public, max-age=30"
    return candidates[:limit]


@router.get("/products/{product_id}/popularity", response_model=schemas.ProductPopularityResponse)
def get_product_popularity(product_id: int, db: Session = Depends(get_db)):
    """Honest social proof, inspired by Myntra/Nykaa/Ajio's "X bought
    recently" badge - a real count of units of this exact product sold in
    the last 30 days from non-cancelled orders, never an invented number."""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    since = datetime.now(timezone.utc) - timedelta(days=30)
    purchased_recently = (
        db.query(func.coalesce(func.sum(models.OrderItem.quantity), 0))
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .filter(
            models.OrderItem.product_id == product_id,
            models.Order.status != "cancelled",
            models.Order.created_at >= since,
        )
        .scalar()
    )
    return {"purchased_recently": purchased_recently}


@router.get("/products/count")
def get_products_count(
    response: Response,
    db: Session = Depends(get_db),
    category: str = Query(None),
    subcategory: str = Query(None),
    group: bool = Query(False),
):
    """Get the total product count, optionally filtered by category/subcategory"""
    response.headers["Cache-Control"] = "public, max-age=30"
    query = db.query(func.count(models.Product.id))
    if category:
        query = query.filter(models.Product.category == category)
    if subcategory:
        query = query.filter(models.Product.subcategory == subcategory)
    if group:
        query = query.filter(models.Product.id.in_(_first_variant_ids(db, category, subcategory)))
    return {"total": query.scalar()}


@router.get("/products/search", response_model=list[schemas.ProductResponse])
def search_products(
    q: str = Query(..., min_length=1),
    db: Session = Depends(get_db)
):
    """Search products by name or description"""
    search_term = f"%{q}%"
    return db.query(models.Product).filter(
        or_(
            models.Product.name.ilike(search_term),
            models.Product.description.ilike(search_term),
            models.Product.category.ilike(search_term)
        )
    ).all()


def _dedupe_by_family(products):
    """One per product family (parent SKU), keeping the first (best-ranked)
    variant - same rule Products.js already applies client-side when
    grouping colour variants into one card."""
    seen = set()
    result = []
    for p in products:
        key = p.parent_sku or f"id-{p.id}"
        if key in seen:
            continue
        seen.add(key)
        result.append(p)
    return result


@router.get("/products/compare", response_model=list[schemas.ProductResponse])
def compare_products(
    ids: str = Query(..., description="Comma-separated product ids, 2-4 of them"),
    db: Session = Depends(get_db),
):
    """Fetch several products for a side-by-side comparison table, inspired
    by Flipkart's "Add to Compare" checkbox (confirmed on Flipkart's own
    product pages - Myntra/Nykaa/Ajio don't appear to offer this). Always
    re-fetches current price/stock/rating from the DB rather than trusting
    whatever a shopper's browser cached when they added an item, so the
    table can't show stale numbers.

    Restricted to one category at a time, same as Flipkart - comparing a
    sock to a bag isn't a meaningful table."""
    try:
        id_list = [int(part) for part in ids.split(",") if part.strip()]
    except ValueError:
        raise HTTPException(status_code=400, detail="ids must be a comma-separated list of integers")

    id_list = list(dict.fromkeys(id_list))  # de-dupe, preserve order
    if len(id_list) < 2 or len(id_list) > 4:
        raise HTTPException(status_code=400, detail="Compare between 2 and 4 products at a time")

    products_by_id = {
        p.id: p for p in db.query(models.Product).filter(models.Product.id.in_(id_list)).all()
    }
    ordered = [products_by_id[pid] for pid in id_list if pid in products_by_id]
    if len(ordered) < 2:
        raise HTTPException(status_code=404, detail="Not enough of these products were found")
    if len({p.category for p in ordered}) > 1:
        raise HTTPException(status_code=400, detail="Can only compare products within the same category")
    return ordered


@router.get("/products/style-finder", response_model=schemas.StyleFinderResponse)
def style_finder(
    db: Session = Depends(get_db),
    category: str = Query(None),
    subcategory: str = Query(None),
    vibe: str = Query(None, description="playful | elegant | cozy"),
    min_price: float = Query(None, ge=0),
    max_price: float = Query(None, ge=0),
    limit: int = Query(12, ge=1, le=50),
):
    """Backs the Style Finder quiz (see frontend StyleFinderModal), inspired
    by Myntra's "My Stylist"/Maya and Nykaa's "Muse" - both narrow a broad
    browse down to a handful of picks through a short Q&A. This has no
    generative AI behind it: `vibe` is matched with the plain keyword
    tagger in app/utils/style_finder.py over each product's own name and
    image filename, never a fabricated recommendation.

    Falls back to dropping the vibe filter (never the category/budget
    answers, which are hard facts the shopper gave) when nothing matches,
    so the quiz never dead-ends into an empty page - `exact` tells the
    frontend which case happened so it can say so honestly.
    """
    query = db.query(models.Product).filter(models.Product.stock > 0)
    if category:
        query = query.filter(models.Product.category == category)
    if subcategory:
        query = query.filter(models.Product.subcategory == subcategory)
    if min_price is not None:
        query = query.filter(models.Product.price >= min_price)
    if max_price is not None:
        query = query.filter(models.Product.price <= max_price)

    candidates = query.order_by(models.Product.rating.desc(), models.Product.id.desc()).all()

    exact = True
    matches = candidates
    if vibe:
        matches = [p for p in candidates if classify_vibe(p.name, p.image_url, p.description) == vibe]
        if not matches:
            exact = False
            matches = candidates

    return {"exact": exact, "products": _dedupe_by_family(matches)[:limit]}


@router.get("/products/my-style", response_model=schemas.MyStyleResponse)
def my_style(
    limit: int = Query(8, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional),
):
    """Homepage "More In Your Style" rail - only for a signed-in shopper
    who finished the Style Finder quiz and picked a real vibe (never
    "surprise me"). Returns no products at all otherwise, so the rail
    simply doesn't render rather than showing a guess."""
    if not current_user or not current_user.preferred_vibe:
        return {"vibe": None, "vibe_label": None, "products": []}

    vibe = current_user.preferred_vibe
    in_stock = db.query(models.Product).filter(models.Product.stock > 0).order_by(
        models.Product.rating.desc(), models.Product.id.desc()
    ).all()
    matches = [p for p in in_stock if classify_vibe(p.name, p.image_url, p.description) == vibe]
    return {
        "vibe": vibe,
        "vibe_label": VIBE_LABELS.get(vibe),
        "products": _dedupe_by_family(matches)[:limit],
    }


@router.get("/products/{product_id}", response_model=schemas.ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)):
    """Get single product by ID"""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/products/{product_id}/variants", response_model=list[schemas.ProductResponse])
def get_product_variants(product_id: int, db: Session = Depends(get_db)):
    """Other colour/size variants of the same product: same parent SKU, or same name for legacy rows"""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    same_family = (
        models.Product.parent_sku == product.parent_sku
        if product.parent_sku
        else models.Product.name == product.name
    )
    return (
        db.query(models.Product)
        .filter(same_family, models.Product.id != product_id)
        .order_by(models.Product.id)
        .all()
    )


@router.get("/products/{product_id}/my-usual-size", response_model=schemas.UsualSizeResponse)
def get_my_usual_size(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional),
):
    """Tells a logged-in shopper which size/colour variant of this product
    line they've genuinely ordered before, inspired by Myntra/ASOS/Zalando's
    purchase-history size recommendations ("you usually pick..."). Only ever
    surfaces a variant from the shopper's own real order history (cancelled
    orders don't count) - there is nothing here to fabricate or default."""
    empty = {"has_preference": False, "variant": None, "ordered_count": 0, "last_ordered_at": None}

    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if not current_user or not product.parent_sku:
        return empty

    row = (
        db.query(
            models.Product,
            func.count(models.OrderItem.id).label("cnt"),
            func.max(models.Order.created_at).label("last_at"),
        )
        .join(models.OrderItem, models.OrderItem.product_id == models.Product.id)
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .filter(
            models.Order.user_id == current_user.id,
            models.Order.status != "cancelled",
            models.Product.parent_sku == product.parent_sku,
        )
        .group_by(models.Product.id)
        .order_by(func.max(models.Order.created_at).desc())
        .first()
    )
    if not row:
        return empty

    variant_product, cnt, last_at = row
    return {
        "has_preference": True,
        "variant": variant_product,
        "ordered_count": cnt,
        "last_ordered_at": last_at,
    }


@router.get("/products/{product_id}/similar", response_model=list[schemas.ProductResponse])
def get_similar_products(
    product_id: int,
    limit: int = Query(8, ge=1, le=20),
    db: Session = Depends(get_db)
):
    """Other products in the same category, ranked by closest price"""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    other_family = (
        or_(models.Product.parent_sku.is_(None), models.Product.parent_sku != product.parent_sku)
        if product.parent_sku
        else models.Product.name != product.name
    )
    return (
        db.query(models.Product)
        .filter(
            models.Product.category == product.category,
            other_family,
        )
        .order_by(func.abs(models.Product.price - product.price))
        .limit(limit)
        .all()
    )


@router.get("/products/{product_id}/frequently-bought-together", response_model=list[schemas.ProductResponse])
def get_frequently_bought_together(
    product_id: int,
    limit: int = Query(4, ge=1, le=10),
    db: Session = Depends(get_db)
):
    """Item-item collaborative filtering: products most often bought in the
    same order as this one, ranked by co-purchase frequency. Falls back to
    same-category picks for products with no purchase history yet."""
    order_ids_subq = (
        db.query(models.OrderItem.order_id)
        .filter(models.OrderItem.product_id == product_id)
        .subquery()
    )

    co_purchased = (
        db.query(
            models.OrderItem.product_id,
            func.count(func.distinct(models.OrderItem.order_id)).label("co_count"),
        )
        .filter(
            models.OrderItem.order_id.in_(db.query(order_ids_subq.c.order_id)),
            models.OrderItem.product_id != product_id,
        )
        .group_by(models.OrderItem.product_id)
        .order_by(func.count(func.distinct(models.OrderItem.order_id)).desc())
        .limit(limit)
        .all()
    )

    product_ids = [row[0] for row in co_purchased]
    products = []
    if product_ids:
        rows_by_id = {p.id: p for p in db.query(models.Product).filter(models.Product.id.in_(product_ids)).all()}
        products = [rows_by_id[pid] for pid in product_ids if pid in rows_by_id]

    if len(products) < limit:
        product = db.query(models.Product).filter(models.Product.id == product_id).first()
        if product:
            exclude_ids = set(product_ids) | {product_id}
            fallback = (
                db.query(models.Product)
                .filter(models.Product.category == product.category, models.Product.id.notin_(exclude_ids))
                .order_by(models.Product.rating.desc())
                .limit(limit - len(products))
                .all()
            )
            products.extend(fallback)

    return products


@router.get("/products/{product_id}/complete-the-look", response_model=list[schemas.ProductResponse])
def get_complete_the_look(
    product_id: int,
    limit: int = Query(6, ge=1, le=12),
    db: Session = Depends(get_db)
):
    """Cross-category styling pick, inspired by Myntra's "Complete the Look"
    / My Stylist: /similar and frequently-bought-together both stay inside
    this product's own category, so a sock shopper never sees anything but
    more socks. This rounds out a small handmade gift set with the store's
    best-rated, in-stock pieces from the OTHER categories instead - e.g. a
    pair of socks surfaces a top slipper and a bag to complete a cozy set."""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    other_categories = [
        row[0]
        for row in (
            db.query(models.Product.category)
            .filter(models.Product.category != product.category, models.Product.stock > 0)
            .distinct()
            .all()
        )
    ]
    if not other_categories:
        return []

    per_category = max(1, limit // len(other_categories))
    picks = []
    seen_ids = set()
    for category in other_categories:
        rows = (
            db.query(models.Product)
            .filter(models.Product.category == category, models.Product.stock > 0)
            .order_by(models.Product.rating.desc(), models.Product.created_at.desc())
            .limit(per_category + 2)
            .all()
        )
        added = 0
        for p in rows:
            if p.id in seen_ids:
                continue
            picks.append(p)
            seen_ids.add(p.id)
            added += 1
            if added >= per_category:
                break

    if len(picks) < limit:
        leftovers = (
            db.query(models.Product)
            .filter(
                models.Product.category.in_(other_categories),
                models.Product.stock > 0,
                models.Product.id.notin_(seen_ids),
            )
            .order_by(models.Product.rating.desc())
            .limit(limit - len(picks))
            .all()
        )
        picks.extend(leftovers)

    return picks[:limit]


@router.post("/products", response_model=schemas.ProductResponse)
def create_product(
    product: schemas.ProductCreate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user)
):
    """Create new product (Admin only)"""
    db_product = models.Product(**product.dict())
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product


@router.put("/products/{product_id}", response_model=schemas.ProductResponse)
def update_product(
    product_id: int,
    product_update: schemas.ProductUpdate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user)
):
    """Update product (Admin only)"""
    db_product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")

    was_out_of_stock = db_product.stock <= 0
    old_price = db_product.price

    update_data = product_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_product, key, value)

    db.commit()
    db.refresh(db_product)

    if was_out_of_stock and db_product.stock > 0:
        _notify_back_in_stock(db, db_product)

    if "price" in update_data and db_product.price < old_price:
        _notify_price_drop(db, db_product)

    return db_product


def _notify_back_in_stock(db: Session, product: models.Product) -> None:
    """Email everyone with a pending "notify me" alert for this product,
    then mark them notified. Silently no-ops per-recipient if SMTP isn't
    configured (send_email logs and returns False) - the alerts still get
    marked so we don't keep retrying a permanently unconfigured mailer."""
    pending_alerts = (
        db.query(models.StockAlert)
        .filter(
            models.StockAlert.product_id == product.id,
            models.StockAlert.notified.is_(False),
        )
        .all()
    )
    if not pending_alerts:
        return

    for alert in pending_alerts:
        send_email(
            alert.email,
            f"Back in stock: {product.name}",
            (
                f"Good news - {product.name} is back in stock at Mahabaleshwar Hills Hub.\n\n"
                f"It's handmade in small batches, so it may sell out again.\n\n"
                f"https://mahabaleshwar-hills-hub-pi.vercel.app/products/{product.id}"
            ),
        )
        notify(
            db,
            alert.user_id,
            "back_in_stock",
            f"Back in stock: {product.name}",
            body="It's handmade in small batches, so it may sell out again.",
            link=f"/products/{product.id}",
        )
        alert.notified = True
        alert.notified_at = func.now()

    db.commit()


def _notify_price_drop(db: Session, product: models.Product) -> None:
    """Email everyone who wishlisted this product while its price was
    higher than it is now, then mark them notified so the same drop
    doesn't re-email on a later unrelated edit. Mirrors
    _notify_back_in_stock above - same best-effort send_email, same
    one-time-per-event guard pattern as stock_alerts.notified."""
    dropped_for = (
        db.query(models.WishlistItem)
        .filter(
            models.WishlistItem.product_id == product.id,
            models.WishlistItem.price_drop_notified.is_(False),
            models.WishlistItem.price_at_add.isnot(None),
            models.WishlistItem.price_at_add > product.price,
        )
        .all()
    )
    if not dropped_for:
        return

    for item in dropped_for:
        user = db.query(models.User).filter(models.User.id == item.user_id).first()
        if user:
            send_email(
                user.email,
                f"Price drop: {product.name}",
                (
                    f"Good news - an item on your wishlist just got cheaper.\n\n"
                    f"{product.name} is now ₹{product.price:.0f} "
                    f"(was ₹{item.price_at_add:.0f}) at Mahabaleshwar Hills Hub.\n\n"
                    f"https://mahabaleshwar-hills-hub-pi.vercel.app/products/{product.id}"
                ),
            )
            notify(
                db,
                user.id,
                "price_drop",
                f"Price drop: {product.name}",
                body=f"Now ₹{product.price:.0f} (was ₹{item.price_at_add:.0f})",
                link=f"/products/{product.id}",
            )
        item.price_drop_notified = True

    db.commit()


@router.delete("/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user)
):
    """Delete product (Admin only)"""
    db_product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    db.delete(db_product)
    db.commit()
    return {"detail": "Product deleted successfully"}


@router.get("/categories")
def get_categories(db: Session = Depends(get_db)):
    """Get all unique product categories"""
    categories = db.query(models.Product.category).distinct().all()
    return {"categories": [cat[0] for cat in categories if cat[0]]}


@router.get("/categories/menu")
def get_category_menu(db: Session = Depends(get_db)):
    """Aggregated category/subcategory data for the header mega menu: a
    product count and one representative thumbnail per category and per
    subcategory, picked from an in-stock product where possible (falling
    back to any product so a sold-out category still gets a thumbnail).
    One query for the whole header, rather than the per-category N+1
    requests Home.js makes for its own category tiles."""
    rows = (
        db.query(
            models.Product.category,
            models.Product.subcategory,
            models.Product.image_url,
            models.Product.stock,
            models.Product.rating,
        )
        .filter(models.Product.category.isnot(None))
        .all()
    )

    def best_thumbnail(candidates):
        in_stock = [r for r in candidates if r.stock and r.stock > 0]
        pool = in_stock or candidates
        if not pool:
            return None
        return max(pool, key=lambda r: (r.rating or 0)).image_url

    categories = {}
    for row in rows:
        entry = categories.setdefault(
            row.category, {"rows": [], "subcategories": {}}
        )
        entry["rows"].append(row)
        if row.subcategory:
            entry["subcategories"].setdefault(row.subcategory, []).append(row)

    result = {}
    for category, data in categories.items():
        result[category] = {
            "product_count": len(data["rows"]),
            "image_url": best_thumbnail(data["rows"]),
            "subcategories": {
                sub: {
                    "product_count": len(sub_rows),
                    "image_url": best_thumbnail(sub_rows),
                }
                for sub, sub_rows in data["subcategories"].items()
            },
        }

    return {"categories": result}