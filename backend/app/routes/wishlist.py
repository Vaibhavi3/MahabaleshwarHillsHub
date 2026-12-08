import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app import models, schemas
from app.utils.auth import get_current_user

router = APIRouter()

MAX_COLLECTIONS_PER_USER = 30


def _get_wishlist_items(db: Session, user_id: int):
    return (
        db.query(models.WishlistItem)
        .options(joinedload(models.WishlistItem.product))
        .filter(models.WishlistItem.user_id == user_id)
        .order_by(models.WishlistItem.created_at.desc())
        .all()
    )


@router.get("/wishlist", response_model=list[schemas.WishlistItemResponse])
def get_wishlist(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """The signed-in user's saved items, tied to their account - like
    Myntra/Nykaa/Ajio, so the wishlist follows them across devices and
    browsers instead of living only in this browser's local storage."""
    return _get_wishlist_items(db, current_user.id)


@router.post("/wishlist/sync", response_model=list[schemas.WishlistItemResponse])
def sync_wishlist(
    payload: schemas.WishlistSyncRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Merge a guest-era, browser-local wishlist into the account on login.
    Called once right after sign-in with whatever product ids were saved in
    this browser's local storage; adds any that aren't already on the
    account and silently skips ids that don't exist (deleted products) or
    are already saved. Always returns the full, merged, account-backed
    list so the frontend can replace its local copy with the source of
    truth. Registered ahead of the /wishlist/{product_id} routes below so
    "sync" is never captured as a product_id path param."""
    if payload.product_ids:
        existing_ids = {
            row[0]
            for row in db.query(models.WishlistItem.product_id).filter(
                models.WishlistItem.user_id == current_user.id
            )
        }
        valid_products = {
            row[0]: row[1]
            for row in db.query(models.Product.id, models.Product.price).filter(
                models.Product.id.in_(payload.product_ids)
            )
        }
        new_ids = set(valid_products.keys()) - existing_ids
        for product_id in new_ids:
            db.add(
                models.WishlistItem(
                    user_id=current_user.id,
                    product_id=product_id,
                    price_at_add=valid_products[product_id],
                )
            )
        if new_ids:
            db.commit()

    return _get_wishlist_items(db, current_user.id)


def _share_status(user: models.User) -> schemas.WishlistShareStatusResponse:
    return schemas.WishlistShareStatusResponse(enabled=bool(user.wishlist_share_token), token=user.wishlist_share_token)


# Registered ahead of the /wishlist/{product_id} routes below, same reason
# as /wishlist/sync above: "share" and "shared" must never be captured as
# a product_id path param.
@router.get("/wishlist/share", response_model=schemas.WishlistShareStatusResponse)
def get_wishlist_share_status(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return _share_status(current_user)


@router.post("/wishlist/share", response_model=schemas.WishlistShareStatusResponse)
def enable_wishlist_share(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Turns on a public, read-only link to this shopper's wishlist -
    matching Myntra/Nykaa/Ajio's "share your wishlist" so a shopper can
    send a gifting hint to family/friends without handing out their
    account. Mints a token the first time; it stays stable across repeat
    calls so the same link keeps working until explicitly turned off."""
    if not current_user.wishlist_share_token:
        current_user.wishlist_share_token = secrets.token_urlsafe(16)
        db.commit()
    return _share_status(current_user)


@router.delete("/wishlist/share", response_model=schemas.WishlistShareStatusResponse)
def disable_wishlist_share(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Revokes the public link - anyone with the old URL gets a 404 from
    here on. Turning sharing back on later mints a brand new token, so an
    old link that was shared around can't quietly come back to life."""
    current_user.wishlist_share_token = None
    db.commit()
    return _share_status(current_user)


@router.get("/wishlist/shared/{token}", response_model=schemas.SharedWishlistResponse)
def get_shared_wishlist(token: str, db: Session = Depends(get_db)):
    """Public, no-login lookup for a shared wishlist link. Only ever
    returns the owner's real saved items - never fabricated ones - and
    never their email/phone/address, just a first name (if they have one)
    to personalize the page for whoever the link was sent to."""
    owner = db.query(models.User).filter(models.User.wishlist_share_token == token).first()
    if not owner:
        raise HTTPException(status_code=404, detail="This wishlist link is invalid or no longer shared")
    return schemas.SharedWishlistResponse(
        owner_first_name=owner.first_name,
        items=_get_wishlist_items(db, owner.id),
    )


def _collection_response(collection: models.WishlistCollection, item_count: int) -> schemas.WishlistCollectionResponse:
    return schemas.WishlistCollectionResponse(
        id=collection.id,
        name=collection.name,
        created_at=collection.created_at,
        item_count=item_count,
    )


def _get_collections_with_counts(db: Session, user_id: int):
    counts = dict(
        db.query(models.WishlistItem.collection_id, func.count(models.WishlistItem.id))
        .filter(models.WishlistItem.user_id == user_id, models.WishlistItem.collection_id.isnot(None))
        .group_by(models.WishlistItem.collection_id)
        .all()
    )
    collections = (
        db.query(models.WishlistCollection)
        .filter(models.WishlistCollection.user_id == user_id)
        .order_by(models.WishlistCollection.created_at.asc())
        .all()
    )
    return [_collection_response(c, counts.get(c.id, 0)) for c in collections]


# Registered ahead of the /wishlist/{product_id} routes below, same reason
# as /wishlist/sync and /wishlist/share above: "collections" must never be
# captured as a product_id path param.
@router.get("/wishlist/collections", response_model=list[schemas.WishlistCollectionResponse])
def get_wishlist_collections(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """A shopper's named wishlist lists (e.g. "Gifts for Mom"), inspired by
    Myntra's wishlist collections. Every shopper also has an implicit "All
    Items" view on the frontend covering every saved item regardless of
    list - this endpoint only returns the extra, named lists on top of
    that."""
    return _get_collections_with_counts(db, current_user.id)


@router.post("/wishlist/collections", response_model=schemas.WishlistCollectionResponse)
def create_wishlist_collection(
    payload: schemas.WishlistCollectionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    existing_count = (
        db.query(models.WishlistCollection)
        .filter(models.WishlistCollection.user_id == current_user.id)
        .count()
    )
    if existing_count >= MAX_COLLECTIONS_PER_USER:
        raise HTTPException(status_code=400, detail=f"You can create up to {MAX_COLLECTIONS_PER_USER} lists")

    collection = models.WishlistCollection(user_id=current_user.id, name=payload.name.strip())
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return _collection_response(collection, 0)


def _get_owned_collection(db: Session, user_id: int, collection_id: int) -> models.WishlistCollection:
    collection = (
        db.query(models.WishlistCollection)
        .filter(models.WishlistCollection.id == collection_id, models.WishlistCollection.user_id == user_id)
        .first()
    )
    if not collection:
        raise HTTPException(status_code=404, detail="List not found")
    return collection


@router.put("/wishlist/collections/{collection_id}", response_model=schemas.WishlistCollectionResponse)
def rename_wishlist_collection(
    collection_id: int,
    payload: schemas.WishlistCollectionUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    collection = _get_owned_collection(db, current_user.id, collection_id)
    collection.name = payload.name.strip()
    db.commit()
    item_count = (
        db.query(models.WishlistItem)
        .filter(models.WishlistItem.collection_id == collection.id)
        .count()
    )
    return _collection_response(collection, item_count)


@router.delete("/wishlist/collections/{collection_id}", response_model=list[schemas.WishlistCollectionResponse])
def delete_wishlist_collection(
    collection_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Deletes the list itself, never the wishlist items in it - those
    just fall back to the unassigned "All Items" view."""
    collection = _get_owned_collection(db, current_user.id, collection_id)
    db.query(models.WishlistItem).filter(models.WishlistItem.collection_id == collection.id).update(
        {"collection_id": None}
    )
    db.delete(collection)
    db.commit()
    return _get_collections_with_counts(db, current_user.id)


@router.put("/wishlist/{product_id}/list", response_model=schemas.WishlistItemResponse)
def move_wishlist_item_to_collection(
    product_id: int,
    payload: schemas.WishlistItemCollectionUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    item = (
        db.query(models.WishlistItem)
        .filter(models.WishlistItem.user_id == current_user.id, models.WishlistItem.product_id == product_id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="This item isn't in your wishlist")

    if payload.collection_id is not None:
        _get_owned_collection(db, current_user.id, payload.collection_id)

    item.collection_id = payload.collection_id
    db.commit()
    db.refresh(item)
    return item


@router.post("/wishlist/{product_id}", response_model=list[schemas.WishlistItemResponse])
def add_to_wishlist(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    existing = (
        db.query(models.WishlistItem)
        .filter(
            models.WishlistItem.user_id == current_user.id,
            models.WishlistItem.product_id == product_id,
        )
        .first()
    )
    if not existing:
        db.add(
            models.WishlistItem(
                user_id=current_user.id,
                product_id=product_id,
                price_at_add=product.price,
            )
        )
        db.commit()

    return _get_wishlist_items(db, current_user.id)


@router.delete("/wishlist/{product_id}", response_model=list[schemas.WishlistItemResponse])
def remove_from_wishlist(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    db.query(models.WishlistItem).filter(
        models.WishlistItem.user_id == current_user.id,
        models.WishlistItem.product_id == product_id,
    ).delete()
    db.commit()

    return _get_wishlist_items(db, current_user.id)
