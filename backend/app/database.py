from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.environ["DATABASE_URL"]

# pool_pre_ping checks a connection is still alive before handing it to a
# request, and pool_recycle retires connections before the 5 min idle
# timeout most hosted Postgres free tiers (and Render's) enforce - without
# these, the first request after any idle gap gets a dead connection and
# either errors or hangs through SQLAlchemy's retry, which is what made
# "the first page load after a while" so slow.
engine = create_engine(DATABASE_URL, echo=False, pool_pre_ping=True, pool_recycle=280)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()