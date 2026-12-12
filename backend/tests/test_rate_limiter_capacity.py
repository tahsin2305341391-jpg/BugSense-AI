from collections import deque

import pytest
from fastapi import HTTPException
from app.core import security


def test_expired_clients_are_removed(monkeypatch):
    monkeypatch.setattr(
        security.time, "monotonic", lambda: 1000.0
    )

    limiter = security.RateLimiter(30)

    for i in range(10000):
        limiter._hits[str(i)] = deque([900.0])

    limiter.check("new-client")

    assert len(limiter._hits) == 1


def test_active_client_capacity(monkeypatch):
    monkeypatch.setattr(
        security.time, "monotonic", lambda: 1000.0
    )

    limiter = security.RateLimiter(30)

    for i in range(10000):
        limiter._hits[str(i)] = deque([999.0])

    with pytest.raises(HTTPException) as exc:
        limiter.check("new-client")

    assert exc.value.status_code == 429
    assert len(limiter._hits) == 10000
