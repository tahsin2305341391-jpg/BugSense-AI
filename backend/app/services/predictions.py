"""Prediction persistence, querying, analytics and CSV export."""
from __future__ import annotations

import csv
import io
import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from ..db.models import Prediction

SORTABLE = {
    "created_at": Prediction.created_at,
    "priority_confidence": Prediction.priority_confidence,
    "severity_confidence": Prediction.severity_confidence,
    "category_confidence": Prediction.category_confidence,
    "inference_ms": Prediction.inference_ms,
    "title": Prediction.title,
}


def save(db: Session, title: str, body: str, result: dict, owner: str | None = None) -> Prediction:
    row = Prediction(
        owner=owner, title=title, body=body, model_name=result["model"],
        priority=result["priority"]["prediction"], priority_confidence=result["priority"]["confidence"],
        severity=result["severity"]["prediction"], severity_confidence=result["severity"]["confidence"],
        category=result["issue_category"]["prediction"], category_confidence=result["issue_category"]["confidence"],
        probabilities={t: result[t]["probabilities"] for t in ("priority", "severity", "issue_category")},
        recommended_team=result["recommended_team"], inference_ms=result["inference_ms"],
        tokens=result.get("tokens") or {},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def to_out(row: Prediction) -> dict:
    p = row.probabilities or {}
    return {
        "id": row.id, "created_at": _aware(row.created_at), "title": row.title, "body": row.body,
        "model": row.model_name,
        "priority": {"prediction": row.priority, "confidence": row.priority_confidence, "probabilities": p.get("priority", {})},
        "severity": {"prediction": row.severity, "confidence": row.severity_confidence, "probabilities": p.get("severity", {})},
        "issue_category": {"prediction": row.category, "confidence": row.category_confidence, "probabilities": p.get("issue_category", {})},
        "recommended_team": row.recommended_team, "inference_ms": row.inference_ms,
        "tokens": row.tokens or None,
    }


def to_summary(row: Prediction) -> dict:
    return {
        "id": row.id, "created_at": _aware(row.created_at), "title": row.title, "model": row.model_name,
        "priority": row.priority, "priority_confidence": row.priority_confidence,
        "severity": row.severity, "severity_confidence": row.severity_confidence,
        "category": row.category, "category_confidence": row.category_confidence,
        "recommended_team": row.recommended_team, "inference_ms": row.inference_ms,
    }


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def owned(stmt, owner: str):
    """Restrict a query to one owner's rows. Rows without an owner are never returned."""
    if not owner:
        raise ValueError("owner is required")
    return stmt.where(Prediction.owner == owner)


def get_owned(db: Session, prediction_id: int, owner: str | None) -> Prediction | None:
    return db.scalars(owned(select(Prediction).where(Prediction.id == prediction_id), owner)).first()


def _filtered(q: str | None, category: str | None, priority: str | None, severity: str | None, model: str | None,
              owner: str | None = None):
    stmt = owned(select(Prediction), owner)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Prediction.title.ilike(like), Prediction.body.ilike(like)))
    if category:
        stmt = stmt.where(Prediction.category == category)
    if priority:
        stmt = stmt.where(Prediction.priority == priority)
    if severity:
        stmt = stmt.where(Prediction.severity == severity)
    if model:
        stmt = stmt.where(Prediction.model_name == model)
    return stmt


def query(db: Session, *, owner=None, q=None, category=None, priority=None, severity=None, model=None,
          sort="created_at", order="desc", page=1, page_size=10) -> dict:
    stmt = _filtered(q, category, priority, severity, model, owner)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    col = SORTABLE.get(sort, Prediction.created_at)
    stmt = stmt.order_by(desc(col) if order == "desc" else asc(col), desc(Prediction.id))
    rows = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return {"items": [to_summary(r) for r in rows], "total": total, "page": page,
            "page_size": page_size, "pages": max(1, math.ceil(total / page_size))}


def export_csv(db: Session, **filters) -> str:
    rows = db.scalars(_filtered(**filters).order_by(desc(Prediction.created_at))).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "created_at", "model", "title", "body", "priority", "priority_confidence",
                "severity", "severity_confidence", "category", "category_confidence",
                "recommended_team_rule_based", "inference_ms"])
    for r in rows:
        w.writerow([r.id, _aware(r.created_at).isoformat(), r.model_name, r.title, r.body,
                    r.priority, f"{r.priority_confidence:.6f}", r.severity, f"{r.severity_confidence:.6f}",
                    r.category, f"{r.category_confidence:.6f}", r.recommended_team, f"{r.inference_ms:.3f}"])
    return buf.getvalue()


def analytics(db: Session, owner: str | None = None) -> dict:
    """Live statistics computed from the caller's own predictions only."""
    if not owner:
        raise ValueError("owner is required")
    scope = Prediction.owner == owner
    total = db.scalar(select(func.count(Prediction.id)).where(scope)) or 0

    def dist(col, classes):
        counts = dict(db.execute(select(col, func.count()).where(scope).group_by(col)).all())
        return {c: int(counts.get(c, 0)) for c in classes}

    by_model = dict(db.execute(select(Prediction.model_name, func.count()).where(scope).group_by(Prediction.model_name)).all())
    avg = db.execute(select(
        func.avg(Prediction.inference_ms), func.avg(Prediction.priority_confidence),
        func.avg(Prediction.severity_confidence), func.avg(Prediction.category_confidence),
    ).where(scope)).one()

    since = datetime.now(timezone.utc) - timedelta(days=13)
    since = since.replace(hour=0, minute=0, second=0, microsecond=0)
    recent_rows = db.execute(select(Prediction.created_at).where(scope, Prediction.created_at >= since)).scalars().all()
    daily = {(since + timedelta(days=i)).date().isoformat(): 0 for i in range(14)}
    for ts in recent_rows:
        k = _aware(ts).date().isoformat()
        if k in daily:
            daily[k] += 1

    teams = dict(db.execute(select(Prediction.recommended_team, func.count()).where(scope).group_by(Prediction.recommended_team)).all())
    recent = db.scalars(select(Prediction).where(scope).order_by(desc(Prediction.created_at), desc(Prediction.id)).limit(6)).all()
    return {
        "source": "live application database (this client's predictions only)",
        "total_predictions": int(total),
        "by_model": {m: int(by_model.get(m, 0)) for m in ("ann", "textcnn")},
        "priority": dist(Prediction.priority, ["low", "medium", "high"]),
        "severity": dist(Prediction.severity, ["minor", "major", "critical"]),
        "category": dist(Prediction.category, ["bug", "feature", "question", "documentation", "other"]),
        "teams": {k: int(v) for k, v in teams.items()},
        "avg_inference_ms": float(avg[0]) if avg[0] is not None else None,
        "avg_confidence": {
            "priority": float(avg[1]) if avg[1] is not None else None,
            "severity": float(avg[2]) if avg[2] is not None else None,
            "issue_category": float(avg[3]) if avg[3] is not None else None,
        },
        "daily": [{"date": d, "count": c} for d, c in daily.items()],
        "recent": [to_summary(r) for r in recent],
    }
