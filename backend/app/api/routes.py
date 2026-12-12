"""HTTP routes."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from ..core.security import client_ip, owner_of
from ..db.models import Prediction
from ..ml.engine import ModelArtifactError
from ..schemas import PredictionOut, PredictionPage, PredictRequest
from ..services import predictions as svc

router = APIRouter(prefix="/api")

Category = Literal["bug", "feature", "question", "documentation", "other"]
Priority = Literal["low", "medium", "high"]
Severity = Literal["minor", "major", "critical"]
ModelQ = Literal["ann", "textcnn"]
SortQ = Literal["created_at", "priority_confidence", "severity_confidence", "category_confidence", "inference_ms", "title"]


def client_header(x_client_id: str | None = Header(
        None, alias="X-Client-Id",
        description="Random 16-64 character id for this browser/client (letters, digits, '-', '_'). "
                    "History, analytics, export and deletion only ever return the caller's own predictions.")):
    """Documents the header in OpenAPI; validation happens in owner_of()."""
    return x_client_id


OWNED = [Depends(client_header)]


def get_db(request: Request):
    db: Session = request.app.state.session_factory()
    try:
        yield db
    finally:
        db.close()


def engine_of(request: Request):
    return request.app.state.engine


@router.get("/health")
def health(request: Request):
    eng = engine_of(request)
    db_ok = True
    try:
        with request.app.state.session_factory() as db:
            db.execute(Prediction.__table__.select().limit(1))
    except Exception:  # noqa: BLE001
        db_ok = False
    status = "ok" if eng.ready and db_ok and not eng.errors else ("degraded" if eng.ready and db_ok else "unavailable")
    return {
        "status": status,
        "time": datetime.now(timezone.utc).isoformat(),
        "models_loaded": eng.available(),
        "model_errors": eng.errors,
        "database": "ok" if db_ok else "error",
        "version": request.app.version,
    }


@router.get("/debug/ip-headers", include_in_schema=False)
def debug_ip_headers(request: Request):
    """Temporary: shows which proxy headers reach the app (only when BUGSENSE_DEBUG_IP_HEADERS=1)."""
    if not request.app.state.settings.debug_ip_headers:
        raise HTTPException(404, detail="Not Found")
    keys = ("forwarded", "client", "real-ip", "cf-", "true-", "x-envoy", "via")
    return {
        "peer": request.client.host if request.client else None,
        "headers": {k: v for k, v in request.headers.items() if any(t in k.lower() for t in keys)},
    }


@router.get("/models")
def models(request: Request):
    eng = engine_of(request)
    store = request.app.state.artifacts
    metrics = store.metrics()
    out = []
    for name in ("ann", "textcnn"):
        info = metrics["models"][name]
        loaded = eng.models.get(name)
        out.append({
            "name": name,
            "display_name": info["display_name"],
            "full_name": info["full_name"],
            "summary": info["summary"],
            "layers": info["layers"],
            "loaded": loaded is not None,
            "error": eng.errors.get(name),
            "parameters": loaded.parameters if loaded else None,
            "selected": metrics["selected_model"] == name,
            "test_metrics": info["test_metrics"],
        })
    return {"models": out, "selected_model": metrics["selected_model"], "config": eng.config or None}


@router.get("/metrics")
def metrics(request: Request):
    return request.app.state.artifacts.metrics()


@router.get("/dataset/statistics")
def dataset_statistics(request: Request):
    stats = request.app.state.artifacts.dataset_statistics()
    if stats is None:
        raise HTTPException(404, detail="results/dataset_statistics.json not found")
    return stats


ALLOWED_RESULT_FILES = {
    f"{m}_{t}_confusion_matrix.png" for m in ("ann", "textcnn") for t in ("priority", "severity", "issue_category")
} | {"ann_training_curves.png", "textcnn_training_curves.png", "dataset_label_distributions.png"}


@router.get("/results/{filename}", include_in_schema=False)
def result_file(filename: str, request: Request):
    if filename not in ALLOWED_RESULT_FILES:
        raise HTTPException(404, detail="Unknown result file")
    path = request.app.state.settings.results_dir / filename
    if not path.is_file():
        raise HTTPException(404, detail=f"{filename} not found in results directory")
    return FileResponse(path, media_type="image/png", headers={"Cache-Control": "public, max-age=86400"})


@router.post("/predict", response_model=PredictionOut, status_code=201, dependencies=OWNED)
def predict(payload: PredictRequest, request: Request, db: Session = Depends(get_db)):
    owner = owner_of(request)
    st = request.app.state.settings
    request.app.state.rate_limiter.check(client_ip(request, st.trusted_proxy_hops, st.client_ip_header))
    request.app.state.global_rate_limiter.check("global")
    try:
        result = engine_of(request).predict(payload.title, payload.body, payload.model)
    except ModelArtifactError as exc:
        raise HTTPException(503, detail=str(exc)) from exc
    row = svc.save(db, payload.title, payload.body, result, owner=owner)
    out = svc.to_out(row)
    out["tokens"] = result["tokens"]
    return out


@router.get("/predictions", response_model=PredictionPage, dependencies=OWNED)
def list_predictions(
    request: Request,
    db: Session = Depends(get_db),
    q: str | None = Query(None, max_length=200),
    category: Category | None = None,
    priority: Priority | None = None,
    severity: Severity | None = None,
    model: ModelQ | None = None,
    sort: SortQ = "created_at",
    order: Literal["asc", "desc"] = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
):
    return svc.query(db, owner=owner_of(request), q=q, category=category, priority=priority, severity=severity, model=model,
                     sort=sort, order=order, page=page, page_size=page_size)


@router.get("/predictions/{prediction_id}", response_model=PredictionOut, dependencies=OWNED)
def get_prediction(prediction_id: int, request: Request, db: Session = Depends(get_db)):
    row = svc.get_owned(db, prediction_id, owner_of(request))
    if row is None:
        raise HTTPException(404, detail=f"Prediction {prediction_id} not found")
    return svc.to_out(row)


@router.delete("/predictions/{prediction_id}", dependencies=OWNED)
def delete_prediction(prediction_id: int, request: Request, db: Session = Depends(get_db)):
    # Only the browser that created a prediction can delete it; others get 404 (no existence leak).
    row = svc.get_owned(db, prediction_id, owner_of(request))
    if row is None:
        raise HTTPException(404, detail=f"Prediction {prediction_id} not found")
    db.delete(row)
    db.commit()
    return {"deleted": prediction_id}


@router.get("/analytics", dependencies=OWNED)
def analytics(request: Request, db: Session = Depends(get_db)):
    return svc.analytics(db, owner_of(request))


@router.get("/export/csv", dependencies=OWNED)
def export_csv(
    request: Request,
    db: Session = Depends(get_db),
    q: str | None = Query(None, max_length=200),
    category: Category | None = None,
    priority: Priority | None = None,
    severity: Severity | None = None,
    model: ModelQ | None = None,
):
    data = svc.export_csv(db, owner=owner_of(request), q=q, category=category, priority=priority, severity=severity, model=model)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    return Response(
        content=data, media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="bugsense-predictions-{stamp}.csv"'},
    )
