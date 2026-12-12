#!/usr/bin/env python3
"""Smoke-test a running BugSense AI API (local or deployed). Standard library only.

Usage:  python scripts/smoke_test.py [http://localhost:8000]
Note: creates one prediction in the target database and deletes it afterwards.
"""
from __future__ import annotations

import json
import secrets
import sys
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000").rstrip("/")
CLIENT_ID = "smoke-" + secrets.token_hex(12)  # predictions are private to this id


def call(method: str, path: str, body: dict | None = None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={"Content-Type": "application/json", "X-Client-Id": CLIENT_ID})
    with urllib.request.urlopen(req, timeout=60) as r:  # noqa: S310
        return r.status, json.loads(r.read() or b"null")


def main() -> int:
    status, health = call("GET", "/api/health")
    print("health:", health["status"], "models:", health["models_loaded"], "errors:", health["model_errors"])
    if health["status"] == "unavailable":
        return 1
    for model in health["models_loaded"]:
        _, p = call("POST", "/api/predict", {
            "title": "Application crashes after clicking the login button",
            "body": "The app closes every time I submit valid login credentials.", "model": model})
        print(f"{model:8s} priority={p['priority']['prediction']:<7} severity={p['severity']['prediction']:<9} "
              f"category={p['issue_category']['prediction']:<14} team={p['recommended_team']} ({p['inference_ms']} ms)")
        call("DELETE", f"/api/predictions/{p['id']}")
    for path in ("/api/models", "/api/metrics", "/api/dataset/statistics", "/api/analytics"):
        s, _ = call("GET", path)
        print(f"{path:28s} {s}")
    print("Smoke test passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
