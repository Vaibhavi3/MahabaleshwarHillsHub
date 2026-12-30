from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas
from app.utils.auth import get_current_user, get_current_admin_user, get_current_user_optional

router = APIRouter()


def is_first_time_customer(db: Session, user: models.User) -> bool:
    """A "new customer" is one who has never had an order placed on their
    account - checked fresh against the orders table (any status; even a
    pending/failed-payment attempt already used up the account's welcome
    offer), never a flag stored at signup, so it stays correct no matter
    how old the account is."""
    return db.query(models.Order.id).filter(models.Order.user_id == user.id).first() is None


def compute_discount(
    coupon: models.Coupon, order_total: float, is_first_order: bool = True
) -> tuple[bool, str, float]:
    """Shared validation used by both the preview endpoint and order creation.
    Returns (is_valid, message, discount_amount)."""
    if not coupon:
        return False, "Invalid coupon code", 0

    if coupon.new_customers_only and not is_first_order:
        return False, "This offer is only valid on your first order", 0

    if not coupon.is_active:
        return False, "This coupon is no longer active", 0

    if coupon.expires_at:
        expires_at = coupon.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return False, "This coupon has expired", 0

    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return False, "This coupon has reached its usage limit", 0

    if order_total < coupon.min_order_value:
        return False, f"Minimum order value for this coupon is ₹{coupon.min_order_value:.0f}", 0

    if coupon.discount_type == "percent":
        discount = order_total * (coupon.discount_value / 100)
        if coupon.max_discount:
            discount = min(discount, coupon.max_discount)
    else:
        discount = coupon.discount_value

    discount = min(discount, order_total)
    return True, "Coupon applied", round(discount, 2)


@router.post("/coupons/validate", response_model=schemas.CouponValidateResponse)
def validate_coupon(
    payload: schemas.CouponValidateRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """Preview a coupon's discount for the current cart total (does not consume usage)."""
    coupon = db.query(models.Coupon).filter(models.Coupon.code.ilike(payload.code.strip())).first()
    is_first_order = is_first_time_customer(db, user) if coupon and coupon.new_customers_only else True
    valid, message, discount = compute_discount(coupon, payload.order_total, is_first_order)
    return schemas.CouponValidateResponse(
        valid=valid,
        message=message,
        discount_amount=discount,
        final_total=round(payload.order_total - discount, 2),
    )


@router.get("/coupons/active", response_model=list[schemas.CouponPublicResponse])
def list_active_coupons(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_optional),
):
    """Public "Available Offers" listing, Myntra/Nykaa/Ajio-style: lets a
    shopper discover and apply a live coupon without already knowing its
    code from somewhere else. Excludes coupons that are inactive, expired,
    hit their usage limit, or (for a logged-in shopper who has already
    placed an order) a "new customers only" welcome offer they're no
    longer eligible for - a guest still sees it, since they may yet turn
    out to be a new customer."""
    now = datetime.now(timezone.utc)
    candidates = (
        db.query(models.Coupon)
        .filter(models.Coupon.is_active.is_(True))
        .order_by(models.Coupon.discount_value.desc())
        .all()
    )
    active = []
    for coupon in candidates:
        if coupon.expires_at:
            expires_at = coupon.expires_at
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at < now:
                continue
        if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
            continue
        if coupon.new_customers_only and current_user is not None and not is_first_time_customer(db, current_user):
            continue
        active.append(coupon)
    return active


@router.get("/coupons/featured", response_model=Optional[schemas.FeaturedCouponResponse])
def get_featured_coupon(db: Session = Depends(get_db)):
    """The current site-wide "Flash Sale" for the homepage/PLP countdown
    banner, inspired by Myntra EORS's live "Early Access Starts In"
    countdown. Returns null when nothing is featured, the featured coupon
    isn't active, it has no real expiry to count down to, or that expiry
    has already passed - the banner never shows a deadline that isn't
    real or has already been missed."""
    now = datetime.now(timezone.utc)
    coupon = (
        db.query(models.Coupon)
        .filter(models.Coupon.is_featured.is_(True), models.Coupon.is_active.is_(True))
        .first()
    )
    if not coupon or not coupon.expires_at:
        return None

    expires_at = coupon.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        return None
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return None
    return coupon


@router.get("/coupons", response_model=list[schemas.CouponResponse])
def list_coupons(db: Session = Depends(get_db), _admin: models.User = Depends(get_current_admin_user)):
    """List all coupons (Admin only)"""
    return db.query(models.Coupon).order_by(models.Coupon.created_at.desc()).all()


def _unfeature_other_coupons(db: Session, keep_id: Optional[int]) -> None:
    """Only one coupon is ever the featured "Flash Sale" at a time, so the
    countdown banner is never ambiguous about which offer it's for."""
    query = db.query(models.Coupon).filter(models.Coupon.is_featured.is_(True))
    if keep_id is not None:
        query = query.filter(models.Coupon.id != keep_id)
    query.update({models.Coupon.is_featured: False}, synchronize_session=False)


@router.post("/coupons", response_model=schemas.CouponResponse)
def create_coupon(
    coupon: schemas.CouponCreate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    """Create a coupon (Admin only)"""
    existing = db.query(models.Coupon).filter(models.Coupon.code.ilike(coupon.code.strip())).first()
    if existing:
        raise HTTPException(status_code=400, detail="A coupon with this code already exists")

    db_coupon = models.Coupon(**{**coupon.dict(), "code": coupon.code.strip().upper()})
    db.add(db_coupon)
    if db_coupon.is_featured:
        db.flush()
        _unfeature_other_coupons(db, db_coupon.id)
    db.commit()
    db.refresh(db_coupon)
    return db_coupon


@router.put("/coupons/{coupon_id}", response_model=schemas.CouponResponse)
def update_coupon(
    coupon_id: int,
    coupon_update: schemas.CouponUpdate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    """Update a coupon (Admin only)"""
    db_coupon = db.query(models.Coupon).filter(models.Coupon.id == coupon_id).first()
    if not db_coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")

    for key, value in coupon_update.dict(exclude_unset=True).items():
        setattr(db_coupon, key, value)

    if coupon_update.is_featured:
        _unfeature_other_coupons(db, db_coupon.id)

    db.commit()
    db.refresh(db_coupon)
    return db_coupon


@router.delete("/coupons/{coupon_id}")
def delete_coupon(
    coupon_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_current_admin_user),
):
    """Delete a coupon (Admin only)"""
    db_coupon = db.query(models.Coupon).filter(models.Coupon.id == coupon_id).first()
    if not db_coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
    db.delete(db_coupon)
    db.commit()
    return {"detail": "Coupon deleted"}
