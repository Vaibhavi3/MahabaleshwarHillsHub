import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.types import Receive, Scope, Send
from app.database import engine, Base
from app.routes import products, users, cart, orders, reviews, payments, coupons, recommendations, crm, stock_alerts, addresses, wishlist, saved_for_later, recently_viewed, return_requests, loyalty, referrals, gift_cards, qna, support, search, notifications, collections, pincode
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create database tables
Base.metadata.create_all(bind=engine)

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