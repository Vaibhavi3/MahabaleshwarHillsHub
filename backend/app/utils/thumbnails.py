"""On-demand, disk-cached image thumbnails.

Every product photo is a single full-resolution AI-generated marketing
collage (400-450KB JPEGs at ~1400px wide) served as-is everywhere a page
needs it - a 40px cart swatch downloads the same bytes as the full product
page hero. That is the single biggest contributor to "products load late":
a 20-card grid alone can be 8MB+ of images before anything else loads.

This resizes a photo DOWN to a requested max width the first time it's
asked for, caches the result on disk, and serves the cached file on every
later request. Resizing only ever shrinks and always keeps the source
image's own aspect ratio (Pillow's thumbnail()) - it never crops to a
different ratio, since every product photo's natural aspect ratio is
intentional and must not be forced into a fixed crop.
"""
import os
from pathlib import Path

from PIL import Image, ImageOps

STATIC_DIR = (Path(__file__).resolve().parents[2] / "static").resolve()
THUMB_CACHE_DIR = STATIC_DIR.parent / "static_thumb_cache"

# A fixed, small set of allowed widths keeps the cache from growing
# unbounded from arbitrary query strings.
ALLOWED_WIDTHS = {120, 160, 240, 320, 480, 640}


def get_or_create_thumbnail(relative_path: str, width: int) -> Path | None:
    """Return the path to a cached thumbnail for relative_path, creating it
    if needed. Returns None if the width isn't allowed, the path escapes
    the static directory, or the source file doesn't exist."""
    if width not in ALLOWED_WIDTHS:
        return None

    rel = Path(relative_path)
    if rel.is_absolute() or ".." in rel.parts:
        return None

    source = (STATIC_DIR / rel).resolve()
    if STATIC_DIR not in source.parents:
        return None
    if not source.is_file():
        return None

    thumb_path = (THUMB_CACHE_DIR / str(width) / rel).resolve()
    if THUMB_CACHE_DIR.resolve() not in thumb_path.parents:
        return None

    if thumb_path.is_file() and thumb_path.stat().st_mtime >= source.stat().st_mtime:
        return thumb_path

    thumb_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode != "RGB":
            im = im.convert("RGB")
        # A very tall max-height bound means only width ever constrains the
        # resize, so the aspect ratio is preserved exactly; thumbnail()
        # never upscales an image already smaller than the box.
        im.thumbnail((width, width * 100), Image.LANCZOS)
        tmp_path = thumb_path.with_name(thumb_path.name + ".tmp")
        im.save(tmp_path, "JPEG", quality=82, optimize=True)
        os.replace(tmp_path, thumb_path)

    return thumb_path
