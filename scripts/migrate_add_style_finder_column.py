"""
One-off: add the `preferred_vibe` column to the existing `users` table,
used by the Style Finder quiz (see backend/app/utils/style_finder.py) to
remember which "vibe" (Playful & Cute / Elegant & Classic / Simple &
Cozy) a shopper picked, so the homepage can show a "More In Your Style"
rail on later visits.

Base.metadata.create_all() (run on every app startup) does not ALTER
existing tables to add columns, so this needs to run once by hand,
following the same pattern as migrate_add_coupon_columns.py.

Safe to re-run - uses ADD COLUMN IF NOT EXISTS.

Run with DATABASE_URL set:
    python migrate_add_style_finder_column.py
"""
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app.database import engine  # noqa: E402

STATEMENT = "ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_vibe VARCHAR(20)"


def main():
    with engine.begin() as conn:
        print("Running:", STATEMENT)
        conn.execute(text(STATEMENT))
    print("Done.")


if __name__ == "__main__":
    if "DATABASE_URL" not in os.environ:
        raise SystemExit("Set DATABASE_URL before running this migration.")
    main()
