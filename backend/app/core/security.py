"""Lightweight safeguards for a public demo deployment.

* Ownership: the frontend generates a random anonymous id per browser and sends it
  as ``X-Client-Id``. Only its SHA-256 hash is stored. History, details, deletion,
  CSV export and analytics are restricted to the caller's own predictions, so one
  visitor cannot read or delete another visitor's issues.
* Rate limiting: a per-IP sliding window on ``POST /api/predict``.
"""
from __future__ import annotations

import hashlib
import re
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

CLIENT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{16,64}$")


def owner_of(request: Request) -> str | None:
    raw = request.headers.get("x-client-id")
    if raw is None or raw == "":
        return None
    if not CLIENT_ID_RE.fullmatch(raw):
        raise HTTPException(400, detail="X-Client-Id must be 16-64 characters of letters, digits, '-' or '_'")
    return hashlib.sha256(raw.encode()).hexdigest()


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class RateLimiter:
    def __init__(self, limit: int, window_s: float = 60.0):
        self.limit, self.window = limit, window_s
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        if self.limit <= 0:
            return
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                retry = int(self.window - (now - q[0])) + 1
                raise HTTPException(429, detail=f"Too many predictions. Try again in {retry} s.",
                                    headers={"Retry-After": str(retry)})
            q.append(now)
            if len(self._hits) > 10_000:  # bound memory
                for k in [k for k, v in self._hits.items() if not v][:5_000]:
                    del self._hits[k]
