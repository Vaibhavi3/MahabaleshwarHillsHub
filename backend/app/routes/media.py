from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from app.utils.thumbnails import ALLOWED_WIDTHS, get_or_create_thumbnail

router = APIRouter()


@router.get("/thumb/{path:path}")
def get_thumbnail(path: str, w: int = Query(...)):
    """Resized, cached variant of a /static file, e.g. /thumb/products/
    burgundy/socks.jpg?w=480 for the /static/products/burgundy/socks.jpg
    original. See app/utils/thumbnails.py for why this exists."""
    if w not in ALLOWED_WIDTHS:
        raise HTTPException(status_code=400, detail=f"w must be one of {sorted(ALLOWED_WIDTHS)}")

    thumb_path = get_or_create_thumbnail(path, w)
    if thumb_path is None:
        raise HTTPException(status_code=404, detail="Image not found")

    return FileResponse(
        thumb_path,
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=86400"},
    )
