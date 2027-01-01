from typing import Optional

from sqlalchemy.orm import Session

from app import models
from app.utils.push import send_push_to_user


def notify(
    db: Session,
    user_id: int,
    type: str,
    title: str,
    body: Optional[str] = None,
    link: Optional[str] = None,
) -> models.Notification:
    """Add an in-app notification row for the header bell's feed, and
    best-effort Web Push the same title/body to any browser this user has
    push enabled on - so it can reach them even with the site closed.

    Only adds to the session - the caller commits as part of whatever
    transaction is already saving the event this notification is about,
    so a notification can never be recorded for a change that itself
    failed to save. send_push_to_user never raises and never commits, so
    it can't affect that transaction either.
    """
    notification = models.Notification(
        user_id=user_id,
        type=type,
        title=title,
        body=body,
        link=link,
    )
    db.add(notification)
    send_push_to_user(db, user_id, title, body, link)
    return notification
