"""
One-off: add wishlist "lists" (collections) support.

Base.metadata.create_all() (run on every app startup) creates the new
`wishlist_collections` table fine, but does not ALTER the existing
`wishlist_items` table to add the new `collection_id` column, so this
needs to run once by hand.

Safe to re-run - uses CREATE TABLE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.

Run with DATABASE_URL set:
    python migrate_add_wishlist_collections.py
"""
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app.database import engine  # noqa: E402

STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS wishlist_collections (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        name VARCHAR(60) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """,
    "CREATE INDEX IF NOT EXISTS ix_wishlist_collections_user_id ON wishlist_collections (user_id)",
    "ALTER TABLE wishlist_items ADD COLUMN IF NOT EXISTS collection_id INTEGER REFERENCES wishlist_collections(id)",
    "CREATE INDEX IF NOT EXISTS ix_wishlist_items_collection_id ON wishlist_items (collection_id)",
]


def main():
    with engine.begin() as conn:
        for stmt in STATEMENTS:
            print("Running:", stmt.strip().splitlines()[0], "...")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    if "DATABASE_URL" not in os.environ:
        raise SystemExit("Set DATABASE_URL before running this migration.")
    main()
