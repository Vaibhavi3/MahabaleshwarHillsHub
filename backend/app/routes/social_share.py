import html
import os

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app import models

router = APIRouter()

# The customer-facing site a shared link ultimately sends a real visitor to
# (never this API's own domain). Override in production via env var.
FRONTEND_URL = os.getenv("FRONTEND_URL", "https://mahabaleshwar-hills-hub-pi.vercel.app").rstrip("/")


def _absolute_image_url(request: Request, image_url: str) -> str:
    """Product images already come back as either a full URL or a path
    under this same API's /static mount - make sure link-preview crawlers
    (which never run app JS) get a real, fetchable absolute URL either way."""
    if not image_url:
        return ""
    if image_url.startswith("http://") or image_url.startswith("https://"):
        return image_url
    return f"{str(request.base_url).rstrip('/')}{image_url}"


@router.get("/share/products/{product_id}", response_class=HTMLResponse)
def share_product(product_id: int, request: Request, db: Session = Depends(get_db)):
    """A tiny server-rendered page just for link previews.

    The React app is a client-side SPA, so a raw /products/{id} link pasted
    into WhatsApp, Facebook or Twitter/X shows nothing but this store's
    generic title - none of them execute JS before generating a preview
    card. This endpoint instead renders plain HTML with real Open Graph
    tags built from the product's actual name, price and photo (never
    fabricated copy), then immediately redirects a real visitor's browser
    on to the actual product page. Crawlers read the <meta> tags before
    that redirect fires; people just bounce through it in an instant."""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()

    target_url = f"{FRONTEND_URL}/products/{product_id}"

    if not product:
        # Nothing honest to show a preview of - send real visitors straight
        # to the product page, which renders its own "not found" state.
        body = f'<meta http-equiv="refresh" content="0; url={html.escape(target_url)}">'
        return HTMLResponse(
            f"<!doctype html><html><head>{body}</head><body></body></html>", status_code=200
        )

    title = html.escape(f"{product.name} - Mahabaleshwar Hills Hub")
    description_source = (product.description or "").strip()
    if not description_source:
        description_source = "Handmade home socks, slidders & bags, shipped free across India."
    description = html.escape(description_source[:197] + ("..." if len(description_source) > 197 else ""))
    price = f"{product.price:.2f}"
    image_url = _absolute_image_url(request, product.image_url)
    safe_target_url = html.escape(target_url)

    image_tags = (
        f'<meta property="og:image" content="{html.escape(image_url)}">\n'
        f'<meta name="twitter:image" content="{html.escape(image_url)}">'
        if image_url
        else ""
    )

    page = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>{title}</title>
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:type" content="product">
<meta property="og:url" content="{safe_target_url}">
<meta property="product:price:amount" content="{price}">
<meta property="product:price:currency" content="INR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
{image_tags}
<meta http-equiv="refresh" content="0; url={safe_target_url}">
<script>window.location.replace({target_url!r});</script>
</head>
<body>
<p>Redirecting to <a href="{safe_target_url}">{title}</a>...</p>
</body>
</html>"""
    return HTMLResponse(page)
