from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.utils.auth import get_current_user
from app.utils.push import get_vapid_public_key

router = APIRouter()


@router.get("/push/vapid-public-key", response_model=schemas.VapidPublicKeyResponse)
def vapid_public_key():
    """The VAPID public key the frontend needs to create a push
    subscription. null when this deployment hasn't set VAPID_PUBLIC_KEY/
    VAPID_PRIVATE_KEY yet - the frontend just hides the "enable push"
    toggle in that case rather than offering a feature that can't work."""
    return schemas.VapidPublicKeyResponse(public_key=get_vapid_public_key())


@router.post("/push/subscribe", status_code=201)
def subscribe_push(
    payload: schemas.PushSubscriptionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Save (or reattach, if this exact browser endpoint already exists -
    e.g. the same device logging in as a different account) a push
    subscription for the signed-in customer."""
    existing = (
        db.query(models.PushSubscription)
        .filter(models.PushSubscription.endpoint == payload.endpoint)
        .first()
    )
    if existing:
        existing.user_id = current_user.id
        existing.p256dh_key = payload.keys.p256dh
        existing.auth_key = payload.keys.auth
    else:
        db.add(
            models.PushSubscription(
                user_id=current_user.id,
                endpoint=payload.endpoint,
                p256dh_key=payload.keys.p256dh,
                auth_key=payload.keys.auth,
            )
        )
    db.commit()
    return {"status": "subscribed"}


@router.post("/push/unsubscribe")
def unsubscribe_push(
    payload: schemas.PushUnsubscribeRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    db.query(models.PushSubscription).filter(
        models.PushSubscription.endpoint == payload.endpoint,
        models.PushSubscription.user_id == current_user.id,
    ).delete()
    db.commit()
    return {"status": "unsubscribed"}
