"""
One-off: create the `push_subscriptions` table backing real browser Web
Push (order status, back-in-stock, price-drop, return/support and
loyalty-points updates reaching the customer even with the site closed -
the same events already behind the header's notification bell).

Base.metadata.create_all() (run on every app startup) already creates this
table automatically on a fresh database, so this script only matters for
an existing production database that needs it added without a restart.
Safe to re-run - uses CREATE TABLE IF NOT EXISTS.

Run with DATABASE_URL set:
    python migrate_add_push_subscriptions_table.py

Push itself stays off until VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY are also
set on the backend (see scripts/generate_vapid_keys.py) - running this
migration alone just adds the table; it doesn't turn push on.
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
    CREATE TABLE IF NOT EXISTS push_subscriptions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        endpoint VARCHAR(500) NOT NULL UNIQUE,
        p256dh_key VARCHAR(255) NOT NULL,
        auth_key VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
    )
    """,
    "CREATE INDEX IF NOT EXISTS ix_push_subscriptions_user_id ON push_subscriptions (user_id)",
]


def main():
    with engine.begin() as conn:
        for stmt in STATEMENTS:
            print("Running:", stmt.strip())
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    if "DATABASE_URL" not in os.environ:
        raise SystemExit("Set DATABASE_URL before running this migration.")
    main()
