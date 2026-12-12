"""Environment-based configuration (pydantic-settings). All values overridable via env or backend/.env."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="BUGSENSE_", extra="ignore")

    app_name: str = "BugSense AI API"
    environment: str = "development"
    log_level: str = "INFO"

    model_dir: Path = REPO_ROOT / "models"
    results_dir: Path = REPO_ROOT / "results"
    reports_dir: Path = REPO_ROOT / "reports"
    database_url: str = f"sqlite:///{(REPO_ROOT / 'data' / 'bugsense.db').as_posix()}"

    # Comma-separated list, e.g. "http://localhost:5173,https://bugsense.vercel.app"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    cors_origin_regex: str | None = None  # e.g. r"https://.*\.vercel\.app"

    default_model: str = "ann"
    predict_rate_limit_per_minute: int = 30  # per client IP; 0 disables
    predict_global_rate_limit_per_minute: int = 300  # all clients together; backstop against IP rotation
    # Number of reverse proxies in front of the app that append to X-Forwarded-For.
    # 0 = ignore the header (local). Render: 1.
    trusted_proxy_hops: int = 0
    # Header set (and overwritten) by the edge proxy with the real client IP, e.g. "cf-connecting-ip"
    # or "true-client-ip". Takes precedence over X-Forwarded-For when present. Only set this if the
    # proxy always overwrites the header, otherwise clients could spoof it.
    client_ip_header: str | None = None
    # Temporary diagnostics: expose /api/debug/ip-headers. Never leave enabled.
    debug_ip_headers: bool = False
    max_title_chars: int = 300
    max_body_chars: int = 20000

    @field_validator("model_dir", "results_dir", "reports_dir", mode="before")
    @classmethod
    def _resolve(cls, v):
        p = Path(v)
        return p if p.is_absolute() else (REPO_ROOT / p).resolve()

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
