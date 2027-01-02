import asyncio
import os
from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from app.database import engine, Base
from app.routes import products, users, cart, orders, reviews, payments, coupons, recommendations, crm, stock_alerts, addresses, wishlist, saved_for_later, recently_viewed, return_requests, loyalty, referrals, gift_cards, qna, support, search, notifications, collections, pincode
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create database tables. This has to finish before the app can serve any
# request, so it stays here, synchronous, at import time.
Base.metadata.create_all(bind=engine)


def _apply_pending_column_migrations():
    """create_all() above only creates missing tables - it never ALTERs an
    existing table to add a column, so columns added after a table's first
    deploy need a one-off ADD COLUMN here. Each statement is IF NOT EXISTS,
    so this stays a no-op on every startup once applied. Kept small (4
    statements) so it's cheap enough to still run before the app accepts
    traffic, which matters for requests that touch these columns."""
    statements = [
        "ALTER TABLE coupons ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE reviews ADD COLUMN IF NOT EXISTS fit VARCHAR(20)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS wishlist_share_token VARCHAR(64)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_wishlist_share_token ON users (wishlist_share_token)",
    ]
    for stmt in statements:
        try:
            with engine.begin() as conn:
                conn.execute(text(stmt))
        except Exception as exc:
            logger.warning("Pending column migration skipped (%s): %s", stmt, exc)


def _sync_seed_catalog():
    """scripts/products_seed.json is the source of truth for new catalogue
    rows, but it only reaches the database when someone runs `python -m
    app.seed` by hand - a category added to that file (e.g. Home Sliders)
    otherwise never reaches a deployed environment. This adds ONLY the rows
    missing by name+color; it deliberately never touches an existing row,
    so it can't overwrite stock/price an admin has since edited in the
    dashboard.

    This used to run at import time with one existence-check query PER seed
    row (294+ round trips to Postgres before the server could answer even
    /health) - on a cold Render boot that padded every single cold start by
    several extra seconds on top of the platform's own boot time. It now
    runs after the app has already started accepting requests, and does the
    existence check as a single query instead of one per row."""
    try:
        import json
        from pathlib import Path
        from app import models
        from app.database import SessionLocal

        seed_file = Path(__file__).resolve().parents[2] / "scripts" / "products_seed.json"
        if not seed_file.exists():
            return
        records = json.loads(seed_file.read_text(encoding="utf-8"))
        db = SessionLocal()
        try:
            existing = {
                (name, color)
                for name, color in db.query(models.Product.name, models.Product.color).all()
            }
            added = 0
            for r in records:
                key = (r["name"], r["color"])
                if key in existing:
                    continue
                existing.add(key)
                description = f"{r['material']} - {r['size']}" if r.get("size") else r["material"]
                if r.get("compare_at_price") and r["compare_at_price"] > r["price"]:
                    description += f" (MRP Rs.{r['compare_at_price']})"
                db.add(models.Product(
                    name=r["name"],
                    description=description,
                    price=r["price"],
                    stock=r["stock"],
                    category=r["category"],
                    image_url=r["image_url"],
                    color=r["color"],
                    size=r.get("size"),
                    material=r.get("material"),
                    is_featured=r["sku"] in {"1160", "10001", "10005", "1345"},
                ))
                added += 1
            if added:
                db.commit()
                logger.info("Catalogue sync: added %d missing product(s) from seed file", added)
        finally:
            db.close()
    except Exception:
        logger.exception("Catalogue seed sync failed")


# Initialize FastAPI app
app = FastAPI(
    title="Mahabaleshwar Hills Hub API",
    description="Full-featured ecommerce API for handmade products",
    version="1.0.0"
)


@app.on_event("startup")
async def _run_startup_maintenance():
    # Cheap (4 statements) and some requests depend on these columns
    # existing, so this still runs before traffic is accepted.
    await run_in_threadpool(_apply_pending_column_migrations)
    # Not awaited on purpose: this can take a couple of seconds over 294+
    # rows and nothing in the request path needs it to have finished - the
    # server should start answering /health and /api/products immediately
    # and let this fill in any missing catalogue rows in the background.
    asyncio.create_task(run_in_threadpool(_sync_seed_catalog))

# Configure CORS - comma-separated origins via env, e.g. "https://your-site.vercel.app,http://localhost:3000"
cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:8000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Product list/JSON payloads compress well (plain text) - this cuts transfer
# time noticeably on the slower mobile connections most of this store's
# customers browse on.
app.add_middleware(GZipMiddleware, minimum_size=500)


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