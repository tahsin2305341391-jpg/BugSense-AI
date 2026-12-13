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


def owner_of(request: Request) -> str:
    """Hash of the caller's X-Client-Id. Required: there are no shared anonymous records."""
    raw = request.headers.get("x-client-id")
    if not raw:
        raise HTTPException(401, detail="Missing X-Client-Id header. Send a random 16-64 character id that identifies this browser or client.")
    if not CLIENT_ID_RE.fullmatch(raw):
        raise HTTPException(400, detail="X-Client-Id must be 16-64 characters of letters, digits, '-' or '_'")
    return hashlib.sha256(raw.encode()).hexdigest()


def client_ip(request: Request, trusted_proxy_hops: int = 0, client_ip_header: str | None = None) -> str:
    """Best-effort real client IP that cannot be spoofed by the client.

    Clients can put anything in X-Forwarded-For; each trusted reverse proxy *appends*
    the address it received the request from. So only the entry written by our own
    proxy — counted from the right — is trustworthy. With ``trusted_proxy_hops=0``
    (local development, no proxy) the header is ignored entirely.
    """
    peer = request.client.host if request.client else "unknown"
    if client_ip_header:
        value = request.headers.get(client_ip_header.lower(), "").split(",")[0].strip()
        if value:
            return value
    if trusted_proxy_hops <= 0:
        return peer
    hops = [h.strip() for h in request.headers.get("x-forwarded-for", "").split(",") if h.strip()]
    if len(hops) >= trusted_proxy_hops:
        return hops[-trusted_proxy_hops]
    return peer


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
            if key not in self._hits and len(self._hits) >= 10_000:
                expired = [
                    k for k, hits in self._hits.items()
                    if not hits or now - hits[-1] > self.window
                ]
                for k in expired:
                    del self._hits[k]

                if len(self._hits) >= 10_000:
                    raise HTTPException(
                        429,
                        detail="Server rate limit reached. Try again shortly.",
                        headers={"Retry-After": str(int(self.window) + 1)},
                    )

            q = self._hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                retry = int(self.window - (now - q[0])) + 1
                raise HTTPException(429, detail=f"Too many predictions. Try again in {retry} s.",
                                    headers={"Retry-After": str(retry)})
            q.append(now)

