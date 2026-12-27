import os
import smtplib
import logging
from email.mime.text import MIMEText

logger = logging.getLogger(__name__)


def send_email(to_email: str, subject: str, body: str) -> bool:
    """Send a plain-text email via the SMTP_* settings from .env.example.

    Those settings are optional and were never wired up before - if they
    are not set, this just logs and returns False instead of failing, so
    callers can treat email as a best-effort notification, not a
    requirement."""
    smtp_server = os.getenv("SMTP_SERVER")
    smtp_port = os.getenv("SMTP_PORT")
    smtp_user = os.getenv("SMTP_USER")
    smtp_password = os.getenv("SMTP_PASSWORD")

    if not all([smtp_server, smtp_port, smtp_user, smtp_password]):
        logger.info("SMTP not configured - skipping email to %s: %s", to_email, subject)
        return False

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = smtp_user
    msg["To"] = to_email

    try:
        with smtplib.SMTP(smtp_server, int(smtp_port), timeout=10) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(smtp_user, [to_email], msg.as_string())
        return True
    except Exception:
        logger.exception("Failed to send email to %s", to_email)
        return False


def notify_admins_new_order(
    order_number: str,
    customer_name: str,
    total_amount: float,
    item_count: int,
    shipping_address: str = None,
) -> None:
    """Email every address in ADMIN_NOTIFICATION_EMAILS (comma-separated)
    that a new order has come in. Best-effort only - a failure here must
    never block the order itself from being placed."""
    admin_emails = [e.strip() for e in os.getenv("ADMIN_NOTIFICATION_EMAILS", "").split(",") if e.strip()]
    if not admin_emails:
        return

    subject = f"New order {order_number} - Rs {total_amount}"
    body = (
        f"A new order has been placed.\n\n"
        f"Order number: {order_number}\n"
        f"Customer: {customer_name}\n"
        f"Items: {item_count}\n"
        f"Total: Rs {total_amount}\n"
        f"Shipping address: {shipping_address or 'Not provided'}\n\n"
        f"View it in the admin dashboard's Orders tab."
    )
    for admin_email in admin_emails:
        send_email(admin_email, subject, body)


def notify_customer_order_shipped(
    to_email: str,
    order_number: str,
    carrier: str = None,
    tracking_number: str = None,
) -> None:
    """Email a customer once their order's status is set to 'shipped'.
    Best-effort only, same as notify_admins_new_order - a failed send must
    never block the status update itself."""
    if not to_email:
        return

    subject = f"Your order {order_number} has shipped"
    tracking_line = (
        f"Carrier: {carrier or 'Courier'}\nTracking ID: {tracking_number}\n\n"
        if tracking_number
        else ""
    )
    body = (
        f"Good news - your order {order_number} has shipped!\n\n"
        f"{tracking_line}"
        f"Track it anytime from the Orders page on our site."
    )
    send_email(to_email, subject, body)
