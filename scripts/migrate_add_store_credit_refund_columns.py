"""
One-off: add the columns needed for the "Refund as Store Credit" choice on
self-service order cancellation and returns (instant Gift Card instead of
waiting on a bank/card refund, matching Nykaa's refund-to-wallet choice).

Safe to re-run - uses ADD COLUMN IF NOT EXISTS.

Run with DATABASE_URL set:
    python migrate_add_store_credit_refund_columns.py
"""
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app.database import engine  # noqa: E402

STATEMENTS = [
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_method VARCHAR(20)",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS store_credit_code VARCHAR(20)",
    "ALTER TABLE order_items ADD COLUMN IF NOT EXISTS refund_method VARCHAR(20)",
    "ALTER TABLE order_items ADD COLUMN IF NOT EXISTS store_credit_code VARCHAR(20)",
    "ALTER TABLE return_requests ADD COLUMN IF NOT EXISTS refund_preference VARCHAR(20) DEFAULT 'original' NOT NULL",
    "ALTER TABLE return_requests ADD COLUMN IF NOT EXISTS store_credit_code VARCHAR(20)",
    "ALTER TABLE gift_cards ADD COLUMN IF NOT EXISTS source_order_id INTEGER REFERENCES orders(id)",
]


def main():
    with engine.begin() as conn:
        for stmt in STATEMENTS:
            print("Running:", stmt)
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    if "DATABASE_URL" not in os.environ:
        raise SystemExit("Set DATABASE_URL before running this migration.")
    main()
