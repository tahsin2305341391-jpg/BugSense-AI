"""FastAPI application factory.

Run locally:  uvicorn app.main:app --reload --port 8000   (from backend/)
"""
from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from .api.routes import router
from .core.config import Settings, get_settings
from .core.security import RateLimiter
from .db.database import Base, ensure_columns, make_engine, make_session_factory
from .ml.engine import InferenceEngine
from .services.artifacts import ArtifactStore

VERSION = "1.0.0"
log = logging.getLogger("bugsense")

ERROR_CODES = {400: "bad_request", 401: "missing_client_id", 404: "not_found", 405: "method_not_allowed", 422: "validation_error", 429: "rate_limited",
               500: "internal_error", 503: "model_unavailable"}


def create_app(settings: Settings | None = None, engine: InferenceEngine | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=settings.log_level.upper(),
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Models are loaded exactly once, at startup.
        if engine is None:
            log.info("Loading model artifacts from %s", settings.model_dir)
            app.state.engine = InferenceEngine(settings.model_dir).load()
        else:
            app.state.engine = engine
        if app.state.engine.errors:
            log.warning("Artifact problems: %s", app.state.engine.errors)
        yield

    app = FastAPI(title=settings.app_name, version=VERSION, lifespan=lifespan,
                  description="Inference API for the BugSense AI ANN and TextCNN issue-triage models.")

    db_engine = make_engine(settings.database_url)
    Base.metadata.create_all(db_engine)
    ensure_columns(db_engine)
    app.state.settings = settings
    app.state.session_factory = make_session_factory(db_engine)
    app.state.rate_limiter = RateLimiter(settings.predict_rate_limit_per_minute)
    app.state.global_rate_limiter = RateLimiter(settings.predict_global_rate_limit_per_minute)
    app.state.artifacts = ArtifactStore(settings.results_dir, settings.reports_dir, settings.model_dir)

    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=settings.cors_origin_regex,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition", "X-Request-ID", "Retry-After"],
    )

    @app.middleware("http")
    async def request_logger(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("Unhandled error rid=%s %s %s", rid, request.method, request.url.path)
            response = JSONResponse(status_code=500, content={"error": {"code": "internal_error", "message": "Internal server error", "details": {"request_id": rid}}})
        ms = (time.perf_counter() - start) * 1000
        response.headers["X-Request-ID"] = rid
        log.info("rid=%s %s %s -> %s (%.1f ms)", rid, request.method, request.url.path, response.status_code, ms)
        return response

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException):
        return JSONResponse(status_code=exc.status_code, headers=getattr(exc, "headers", None), content={"error": {
            "code": ERROR_CODES.get(exc.status_code, "error"), "message": str(exc.detail), "details": None}})

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError):
        details = [{"field": ".".join(str(p) for p in e["loc"] if p != "body"), "message": e["msg"]} for e in exc.errors()]
        msg = "; ".join(f"{d['field']}: {d['message']}" for d in details) or "Invalid request"
        return JSONResponse(status_code=422, content={"error": {"code": "validation_error", "message": msg, "details": details}})

    @app.get("/", include_in_schema=False)
    def root():
        return {"name": settings.app_name, "version": VERSION, "docs": "/docs", "health": "/api/health"}

    app.include_router(router)
    return app


app = create_app()
