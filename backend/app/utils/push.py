"""
Best-effort Web Push delivery for the header notification bell's events
(order status, back-in-stock, price-drop, return/support, loyalty points).

Same "optional, silently skipped if unconfigured" pattern as app/utils/
email.py's SMTP_* settings: VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY are a pair
this deployment generates for itself (see scripts/generate_vapid_keys.py)
and stores as env vars - nothing the customer or the store owner signs up
for with a third party, unlike e.g. Firebase Cloud Messaging.
"""
import json
import logging
import os
from typing import Optional

from sqlalchemy.orm import Session

from app import models

logger = logging.getLogger(__name__)

try:
    from pywebpush import webpush, WebPushException
except ImportError:  # pragma: no cover - exercised only if the dependency is missing
    webpush = None

    class WebPushException(Exception):
        pass


def get_vapid_public_key() -> Optional[str]:
    return os.getenv("VAPID_PUBLIC_KEY") or None


def _vapid_private_key() -> Optional[str]:
    return os.getenv("VAPID_PRIVATE_KEY") or None


def send_push_to_user(
    db: Session,
    user_id: int,
    title: str,
    body: Optional[str] = None,
    link: Optional[str] = None,
) -> None:
    """Push `title`/`body` to every browser this user has subscribed from.

    Never raises and never commits the session - a push failure (or this
    deployment simply not having VAPID_* set yet) must never block the
    order/event this notification is about. Subscriptions the push
    service reports as gone (404/410 - the user uninstalled, cleared site
    data, etc.) are queued for delete so the next caller's commit cleans
    them up; this function itself performs no commit.
    """
    if webpush is None:
        logger.info("pywebpush not installed - skipping push to user %s", user_id)
        return

    private_key = _vapid_private_key()
    public_key = get_vapid_public_key()
    if not private_key or not public_key:
        logger.info("VAPID not configured - skipping push to user %s: %s", user_id, title)
        return

    subscriptions = (
        db.query(models.PushSubscription)
        .filter(models.PushSubscription.user_id == user_id)
        .all()
    )
    if not subscriptions:
        return

    claim_email = os.getenv("VAPID_CLAIM_EMAIL", "mailto:support@example.com")
    payload = json.dumps({"title": title, "body": body or "", "url": link or "/"})

    for subscription in subscriptions:
        try:
            webpush(
                subscription_info={
                    "endpoint": subscription.endpoint,
                    "keys": {
                        "p256dh": subscription.p256dh_key,
                        "auth": subscription.auth_key,
                    },
                },
                data=payload,
                vapid_private_key=private_key,
                vapid_claims={"sub": claim_email},
            )
        except WebPushException as exc:
            status_code = getattr(getattr(exc, "response", None), "status_code", None)
            if status_code in (404, 410):
                db.delete(subscription)
            else:
                logger.warning("Push failed for user %s (status %s): %s", user_id, status_code, exc)
        except Exception:
            logger.exception("Unexpected push failure for user %s", user_id)
