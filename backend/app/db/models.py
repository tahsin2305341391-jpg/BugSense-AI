"""ORM models."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Prediction(Base):
    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    # SHA-256 of the anonymous per-browser client id (X-Client-Id). NULL = created without one.
    owner: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True, default=None)

    title: Mapped[str] = mapped_column(String(300), nullable=False)
    body: Mapped[str] = mapped_column(Text, default="")
    model_name: Mapped[str] = mapped_column(String(16), index=True)

    priority: Mapped[str] = mapped_column(String(16), index=True)
    priority_confidence: Mapped[float] = mapped_column(Float)
    severity: Mapped[str] = mapped_column(String(16), index=True)
    severity_confidence: Mapped[float] = mapped_column(Float)
    category: Mapped[str] = mapped_column(String(24), index=True)
    category_confidence: Mapped[float] = mapped_column(Float)

    probabilities: Mapped[dict] = mapped_column(JSON)
    recommended_team: Mapped[str] = mapped_column(String(64))
    inference_ms: Mapped[float] = mapped_column(Float)
    tokens: Mapped[dict] = mapped_column(JSON, default=dict)
