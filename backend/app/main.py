import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.types import Receive, Scope, Send
from sqlalchemy import text
from app.database import engine, Base
from app.routes import products, users, cart, orders, reviews, payments, coupons, recommendations, crm, stock_alerts, addresses, wishlist, saved_for_later, recently_viewed, return_requests, loyalty, referrals, gift_cards, qna, support, search, notifications, collections, pincode
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create database tables
Base.metadata.create_all(bind=engine)

# create_all() above only creates missing tables - it never ALTERs an
# existing table to add a column, so columns added after a table's first
# deploy need a one-off ADD COLUMN here. Each statement is IF NOT EXISTS,
# so this stays a no-op on every startup once applied.
_PENDING_COLUMN_MIGRATIONS = [
    "ALTER TABLE coupons ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE",
    "ALTER TABLE reviews ADD COLUMN IF NOT EXISTS fit VARCHAR(20)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS wishlist_share_token VARCHAR(64)",
    "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_wishlist_share_token ON users (wishlist_share_token)",
]
for _stmt in _PENDING_COLUMN_MIGRATIONS:
    try:
        with engine.begin() as _conn:
            _conn.execute(text(_stmt))
    except Exception as _exc:
        logger.warning("Pending column migration skipped (%s): %s", _stmt, _exc)

# scripts/products_seed.json is the source of truth for new catalogue rows,
# but it only reaches the database when someone runs `python -m app.seed` by
# hand - a category added to that file (e.g. Home Sliders) otherwise never
# reaches a deployed environment. This adds ONLY the rows missing by
# name+color; it deliberately never touches an existing row, so it can't
# overwrite stock/price an admin has since edited in the dashboard.
try:
    import json
    from pathlib import Path
    from app import models
    from app.database import SessionLocal

    _seed_file = Path(__file__).resolve().parents[2] / "scripts" / "products_seed.json"
    if _seed_file.exists():
        _seed_db = SessionLocal()
        try:
            _records = json.loads(_seed_file.read_text(encoding="utf-8"))
            _added = 0
            for _r in _records:
                _exists = _seed_db.query(models.Product).filter(
                    models.Product.name == _r["name"],
                    models.Product.color == _r["color"],
                ).first()
                if _exists:
                    continue
                _description = f"{_r['material']} - {_r['size']}" if _r.get("size") else _r["material"]
                if _r.get("compare_at_price") and _r["compare_at_price"] > _r["price"]:
                    _description += f" (MRP Rs.{_r['compare_at_price']})"
                _seed_db.add(models.Product(
                    name=_r["name"],
                    description=_description,
                    price=_r["price"],
                    stock=_r["stock"],
                    category=_r["category"],
                    image_url=_r["image_url"],
                    color=_r["color"],
                    size=_r.get("size"),
                    material=_r.get("material"),
                    is_featured=_r["sku"] in {"1160", "10001", "10005", "1345"},
                ))
                _added += 1
            if _added:
                _seed_db.commit()
                logger.info("Catalogue sync: added %d missing product(s) from seed file", _added)
        finally:
            _seed_db.close()
except Exception:
    logger.exception("Catalogue seed sync failed")

# Initialize FastAPI app
app = FastAPI(
    title="Mahabaleshwar Hills Hub API",
    description="Full-featured ecommerce API for handmade products",
    version="1.0.0"
)

# Configure CORS - comma-separated origins via env, e.g. "https://your-site.vercel.app,http://localhost:3000"
cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:8000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class StaticExemptGZipMiddleware(GZipMiddleware):
    """Starlette's GZipMiddleware wraps the whole app, /static included -
    it was re-gzipping already-compressed product JPEGs (no size benefit,
    pure CPU waste), and testing this change found that the resulting
    `Content-Encoding: gzip` on an image response gets the request
    rejected outright by Chrome's cross-origin response blocking (ORB)
    for the Vercel-frontend/Render-backend cross-origin image requests
    this site makes on every single page. That silent, intermittent
    image failure - not just file size - is a real contributor to the
    "products load very late" complaint. JSON API responses are
    unaffected; this only skips compression for /static/*."""

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"].startswith("/static/"):
            await self.app(scope, receive, send)
            return
        await super().__call__(scope, receive, send)


# Product list/JSON payloads compress well (plain text) - this cuts transfer
# time noticeably on the slower mobile connections most of this store's
# customers browse on.
app.add_middleware(StaticExemptGZipMiddleware, minimum_size=500)


@app.middleware("http")
async def add_static_cache_headers(request: Request, call_next):
    """Product photos never change in place (a new photo gets a new
    filename), so letting the browser reuse them for a day avoids
    re-fetching every image on every visit from a backend that may just
    have cold-started."""
    response = await call_next(request)
    if request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "public, max-age=86400"
    return response

static_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")
os.makedirs(static_dir, exist_ok=True)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# Include routers
app.include_router(products.router, prefix="/api", tags=["products"])
app.include_router(users.router, prefix="/api", tags=["users"])
app.include_router(cart.router, prefix="/api", tags=["cart"])
app.include_router(orders.router, prefix="/api", tags=["orders"])
app.include_router(reviews.router, prefix="/api", tags=["reviews"])
app.include_router(payments.router, prefix="/api", tags=["payments"])
app.include_router(coupons.router, prefix="/api", tags=["coupons"])
app.include_router(recommendations.router, prefix="/api", tags=["recommendations"])
app.include_router(crm.router, prefix="/api", tags=["crm"])
app.include_router(stock_alerts.router, prefix="/api", tags=["stock-alerts"])
app.include_router(addresses.router, prefix="/api", tags=["addresses"])
app.include_router(wishlist.router, prefix="/api", tags=["wishlist"])
app.include_router(saved_for_later.router, prefix="/api", tags=["saved-for-later"])
app.include_router(recently_viewed.router, prefix="/api", tags=["recently-viewed"])
app.include_router(return_requests.router, prefix="/api", tags=["return-requests"])
app.include_router(loyalty.router, prefix="/api", tags=["loyalty"])
app.include_router(referrals.router, prefix="/api", tags=["referrals"])
app.include_router(gift_cards.router, prefix="/api", tags=["gift-cards"])
app.include_router(qna.router, prefix="/api", tags=["qna"])
app.include_router(support.router, prefix="/api", tags=["support"])
app.include_router(search.router, prefix="/api", tags=["search"])
app.include_router(notifications.router, prefix="/api", tags=["notifications"])
app.include_router(collections.router, prefix="/api", tags=["collections"])
app.include_router(pincode.router, prefix="/api", tags=["pincode"])


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "Welcome to Mahabaleshwar Hills Hub API",
        "docs": "/docs",
        "version": "1.0.0"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)