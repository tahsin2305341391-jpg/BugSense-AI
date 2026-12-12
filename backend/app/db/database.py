"""SQLAlchemy engine / session setup for SQLite."""
from __future__ import annotations

from pathlib import Path

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Base(DeclarativeBase):
    pass


def make_engine(url: str) -> Engine:
    if url.startswith("sqlite:///") and ":memory:" not in url:
        Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    kwargs = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {}
    if ":memory:" in url:
        from sqlalchemy.pool import StaticPool
        kwargs["poolclass"] = StaticPool
    engine = create_engine(url, future=True, **kwargs)

    if url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _pragmas(conn, _):  # pragma: no cover - trivial
            cur = conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL")
            cur.execute("PRAGMA foreign_keys=ON")
            cur.close()
    return engine


def make_session_factory(engine: Engine) -> sessionmaker:
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, future=True)


def ensure_columns(engine: Engine) -> None:
    """Minimal forward migration for databases created by earlier versions."""
    insp = inspect(engine)
    if "predictions" not in insp.get_table_names():
        return
    cols = {c["name"] for c in insp.get_columns("predictions")}
    with engine.begin() as conn:
        if "owner" not in cols:
            conn.execute(text("ALTER TABLE predictions ADD COLUMN owner VARCHAR(64)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_predictions_owner ON predictions (owner)"))
