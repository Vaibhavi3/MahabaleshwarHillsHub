"""
One-off: add "Continue with Google" support - a google_sub column on
`users`, storing the stable Google account id (the Firebase ID token's
`sub` claim) so a shopper who signs in with Google is matched back to the
same account every time, even if their Google email address ever
changes. Matches Myntra/Nykaa/Ajio's one-tap Google login alongside
password and mobile-OTP login.

Base.metadata.create_all() (run on every app startup) does not ALTER an
existing table to add a column, so this needs to run once by hand.

Safe to re-run - uses ADD COLUMN IF NOT EXISTS / CREATE UNIQUE INDEX IF
NOT EXISTS. No backfill needed: existing accounts simply start with a
NULL google_sub until they sign in with Google, at which point POST
/api/auth/google/login links it automatically by matching email.

Run with DATABASE_URL set (before merging the PR that adds the
/auth/google/login endpoint, so the deploy that follows can use it):
    python migrate_add_google_sub.py
"""
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app.database import engine  # noqa: E402

STATEMENTS = [
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR(128)",
    "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users (google_sub)",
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
