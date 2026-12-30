import re

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app import models, schemas
from app.utils.auth import get_current_admin_user

router = APIRouter()


def _slugify(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug or "gift-set"


def _unique_slug(db: Session, title: str, exclude_id: int | None = None) -> str:
    base = _slugify(title)
    slug = base
    n = 2
    while True:
        query = db.query(models.Bundle).filter(models.Bundle.slug == slug)
        if exclude_id is not None:
            query = query.filter(models.Bundle.id != exclude_id)
        if not query.first():
            return slug
        slug = f"{base}-{n}"
        n += 1


def _cover_image(bundle: models.Bundle) -> str | None:
    if bundle.banner_image_url:
        return bundle.banner_image_url
    for item in bundle.items:
        if item.product and item.product.image_url:
            return item.product.image_url
    return None


def _to_response(bundle: models.Bundle) -> schemas.BundleResponse:
    regular_total = sum((item.product.price if item.product else 0) * item.quantity for item in bundle.items)
    savings = max(0.0, round(regular_total - bundle.bundle_price, 2))
    return schemas.BundleResponse(
        id=bundle.id,
        title=bundle.title,
        slug=bundle.slug,
        description=bundle.description,
        banner_image_url=bundle.banner_image_url,
        bundle_price=bundle.bundle_price,
        is_active=bundle.is_active,
        display_order=bundle.display_order,
        cover_image=_cover_image(bundle),
        regular_total=round(regular_total, 2),
        savings_amount=savings,
        item_count=len(bundle.items),
        created_at=bundle.created_at,
    )


def _to_detail_response(bundle: models.Bundle) -> schemas.BundleDetailResponse:
    base = _to_response(bundle)
    items = [schemas.BundleItemResponse(product=item.product, quantity=item.quantity) for item in bundle.items if item.product]
    return schemas.BundleDetailResponse(**base.model_dump(), items=items)


@router.get("/bundles", response_model=list[schemas.BundleDetailResponse])
def list_bundles(db: Session = Depends(get_db)):
    """Active, non-empty Gift Set bundles for homepage merchandising and
    for the cart/checkout pages (which mirror the backend's own discount
    math client-side for instant messaging - see utils/bundles.js), each
    with its full item list. A bundle only shows a real saving once its
    real component prices beat its real bundle price - never a fabricated
    discount."""
    bundles = (
        db.query(models.Bundle)
        .options(joinedload(models.Bundle.items).joinedload(models.BundleProduct.product))
        .filter(models.Bundle.is_active.is_(True))
        .order_by(models.Bundle.display_order, models.Bundle.id)
        .all()
    )
    return [_to_detail_response(b) for b in bundles if b.items]


@router.get("/bundles/{slug}", response_model=schemas.BundleDetailResponse)
def get_bundle(slug: str, db: Session = Depends(get_db)):
    bundle = (
        db.query(models.Bundle)
        .options(joinedload(models.Bundle.items).joinedload(models.BundleProduct.product))
        .filter(models.Bundle.slug == slug, models.Bundle.is_active.is_(True))
        .first()
    )
    if not bundle:
        raise HTTPException(status_code=404, detail="Gift set not found")
    return _to_detail_response(bundle)


@router.get("/admin/bundles", response_model=list[schemas.BundleResponse])
def admin_list_bundles(
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    bundles = (
        db.query(models.Bundle)
        .options(joinedload(models.Bundle.items).joinedload(models.BundleProduct.product))
        .order_by(models.Bundle.display_order, models.Bundle.id)
        .all()
    )
    return [_to_response(b) for b in bundles]


@router.get("/admin/bundles/{bundle_id}", response_model=schemas.BundleDetailResponse)
def admin_get_bundle(
    bundle_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    bundle = (
        db.query(models.Bundle)
        .options(joinedload(models.Bundle.items).joinedload(models.BundleProduct.product))
        .filter(models.Bundle.id == bundle_id)
        .first()
    )
    if not bundle:
        raise HTTPException(status_code=404, detail="Gift set not found")
    return _to_detail_response(bundle)


@router.post("/admin/bundles", response_model=schemas.BundleResponse)
def admin_create_bundle(
    payload: schemas.BundleCreate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    slug = _unique_slug(db, payload.slug or payload.title)
    bundle = models.Bundle(
        title=payload.title,
        slug=slug,
        description=payload.description,
        banner_image_url=payload.banner_image_url,
        bundle_price=payload.bundle_price,
        is_active=payload.is_active,
        display_order=payload.display_order,
    )
    db.add(bundle)
    db.commit()
    db.refresh(bundle)
    return _to_response(bundle)


@router.put("/admin/bundles/{bundle_id}", response_model=schemas.BundleResponse)
def admin_update_bundle(
    bundle_id: int,
    payload: schemas.BundleUpdate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    bundle = db.query(models.Bundle).filter(models.Bundle.id == bundle_id).first()
    if not bundle:
        raise HTTPException(status_code=404, detail="Gift set not found")

    data = payload.model_dump(exclude_unset=True)
    if "title" in data and "slug" not in data:
        data["slug"] = _unique_slug(db, data["title"], exclude_id=bundle_id)
    elif "slug" in data and data["slug"]:
        data["slug"] = _unique_slug(db, data["slug"], exclude_id=bundle_id)

    for key, value in data.items():
        setattr(bundle, key, value)

    db.commit()
    db.refresh(bundle)
    return _to_response(bundle)


@router.delete("/admin/bundles/{bundle_id}")
def admin_delete_bundle(
    bundle_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    bundle = db.query(models.Bundle).filter(models.Bundle.id == bundle_id).first()
    if not bundle:
        raise HTTPException(status_code=404, detail="Gift set not found")
    db.delete(bundle)
    db.commit()
    return {"detail": "Gift set deleted"}


@router.post("/admin/bundles/{bundle_id}/products", response_model=schemas.BundleResponse)
def admin_add_product(
    bundle_id: int,
    payload: schemas.BundleProductAdd,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    bundle = db.query(models.Bundle).filter(models.Bundle.id == bundle_id).first()
    if not bundle:
        raise HTTPException(status_code=404, detail="Gift set not found")
    product = db.query(models.Product).filter(models.Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    existing = (
        db.query(models.BundleProduct)
        .filter(
            models.BundleProduct.bundle_id == bundle_id,
            models.BundleProduct.product_id == payload.product_id,
        )
        .first()
    )
    if existing:
        existing.quantity = payload.quantity
    else:
        db.add(
            models.BundleProduct(
                bundle_id=bundle_id,
                product_id=payload.product_id,
                quantity=payload.quantity,
                display_order=payload.display_order,
            )
        )
    db.commit()

    db.refresh(bundle)
    return _to_response(bundle)


@router.delete("/admin/bundles/{bundle_id}/products/{product_id}", response_model=schemas.BundleResponse)
def admin_remove_product(
    bundle_id: int,
    product_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    bundle = db.query(models.Bundle).filter(models.Bundle.id == bundle_id).first()
    if not bundle:
        raise HTTPException(status_code=404, detail="Gift set not found")

    db.query(models.BundleProduct).filter(
        models.BundleProduct.bundle_id == bundle_id,
        models.BundleProduct.product_id == product_id,
    ).delete()
    db.commit()
    db.refresh(bundle)
    return _to_response(bundle)
