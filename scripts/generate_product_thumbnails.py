"""
One-off (and re-runnable) image pipeline: generate a small, compressed
preview JPEG for every product photo, mirrored under
backend/static/products_thumb/<same relative path>.

Why: every product photo is a single full-resolution AI-generated collage
(prepare_catalog.py caps them at 1600px, ~300-450KB each). That is the
right size for the PDP hero/zoom, but a category grid or a cart line item
only ever displays it at 150-300px - the owner-reported "products load
very late" complaint is largely this: dozens of 400KB originals downloading
for a grid that only needs ~30KB versions of each.

This NEVER crops or changes the aspect ratio - only shrinks the longest
edge down to MAX_DIMENSION, same as prepare_catalog.py's own resize step,
so the "no forced-aspect-ratio crop on product images" rule still holds.
The frontend (see frontend/src/components/ProductImage.js) requests the
thumb path for grid/listing/line-item contexts and falls back to the
full-res original on any 404, so this is safe to run partially or skip
entirely without breaking anything.

Safe to re-run: skips any thumbnail that is already newer than its source.

Run locally (not part of the deployed backend - these are static files
committed to the repo, nothing resizes at request time on Render):
    pip install pillow
    python scripts/generate_product_thumbnails.py
"""
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = REPO_ROOT / "backend" / "static" / "products"
DST_DIR = REPO_ROOT / "backend" / "static" / "products_thumb"

MAX_DIMENSION = 640
JPEG_QUALITY = 72


def generate_thumbnail(src_path: Path, dst_path: Path) -> bool:
    if dst_path.exists() and dst_path.stat().st_mtime >= src_path.stat().st_mtime:
        return False

    with Image.open(src_path) as im:
        im = im.convert("RGB")
        width, height = im.size
        longest = max(width, height)
        if longest > MAX_DIMENSION:
            scale = MAX_DIMENSION / longest
            im = im.resize((max(1, round(width * scale)), max(1, round(height * scale))), Image.LANCZOS)

        dst_path.parent.mkdir(parents=True, exist_ok=True)
        im.save(dst_path, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
    return True


def main():
    sources = sorted(SRC_DIR.rglob("*.jpg"))
    if not sources:
        raise SystemExit(f"No product photos found under {SRC_DIR}")

    generated = 0
    skipped = 0
    for src_path in sources:
        rel = src_path.relative_to(SRC_DIR)
        dst_path = DST_DIR / rel
        if generate_thumbnail(src_path, dst_path):
            generated += 1
        else:
            skipped += 1

    print(f"Thumbnails generated: {generated}, already up to date: {skipped}, total: {len(sources)}")


if __name__ == "__main__":
    main()
