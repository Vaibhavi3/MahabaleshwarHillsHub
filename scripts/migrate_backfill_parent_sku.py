"""
One-off: backfill `products.parent_sku` for rows that don't have it set.

`parent_sku` is the shared family key that groups colour variants of the
same design together - it already powers the PDP colour-swatch selector,
the cart's colour-swap chips, bestseller family grouping and the new grid
colour swatches (frontend/src/components/ProductCard.js), but nothing in
this repo's seed/catalogue scripts ever actually wrote a value into it
(app/seed.py didn't copy it from the catalogue's `sku` field, and none of
the add_marketing_products_*.py scripts set it either) - see the fix in
app/seed.py in this same change for new seeds going forward. On a database
seeded before that fix, parent_sku is NULL on every row, which silently
disables every one of those colour-variant features even when a product
genuinely has multiple colours.

This groups existing rows by `name` (the same identity Products of the
same design share, confirmed against scripts/products_seed.json) and, for
any name with more than one row, assigns them a shared parent_sku:
  - if any row in the group already has one set, every row in the group
    is aligned to that same value (so this is safe to run even if some
    rows were set by hand or by a future fix to app/seed.py)
  - otherwise a new value is derived from the product name

Only ever fills in NULL parent_sku - never overwrites a row that already
has a (possibly different) value some other row in its group doesn't
share, since that would mean two truly different designs happen to share
a name, which this script can't safely guess at; those are printed so a
human can look at them.

Safe to re-run - every row it has already filled in is skipped next time.

Run with DATABASE_URL set, against production, any time after merging
(it only touches existing rows, doesn't change schema, and the column
already exists from the earlier migrate_add_product_sku_gallery.py):
    python scripts/migrate_backfill_parent_sku.py
"""
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app.database import engine  # noqa: E402


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return f"fam-{slug}"[:50]


def main():
    with engine.begin() as conn:
        rows = conn.execute(text("SELECT id, name, parent_sku FROM products")).fetchall()

        by_name = defaultdict(list)
        for row in rows:
            by_name[row.name].append(row)

        filled = 0
        conflicts = []
        for name, group in by_name.items():
            if len(group) < 2:
                continue  # only one colour on record - nothing to group

            existing_values = {row.parent_sku for row in group if row.parent_sku}
            if len(existing_values) > 1:
                conflicts.append((name, sorted(existing_values)))
                continue

            key = next(iter(existing_values), None) or slugify(name)
            for row in group:
                if row.parent_sku is None:
                    conn.execute(
                        text("UPDATE products SET parent_sku = :key WHERE id = :id"),
                        {"key": key, "id": row.id},
                    )
                    filled += 1

        print(f"Backfilled parent_sku on {filled} product row(s).")
        if conflicts:
            print("Skipped (same name, already-conflicting parent_sku values - check by hand):")
            for name, values in conflicts:
                print(f"  {name!r}: {values}")


if __name__ == "__main__":
    if "DATABASE_URL" not in os.environ:
        raise SystemExit("Set DATABASE_URL before running this migration.")
    main()
