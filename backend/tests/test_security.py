"""Ownership scoping and rate limiting for the public deployment."""
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

A = {"X-Client-Id": "browser-aaaaaaaaaaaaaaaa"}
B = {"X-Client-Id": "browser-bbbbbbbbbbbbbbbb"}


def _predict(client, headers, title="Login button does nothing"):
    r = client.post("/api/predict", json={"title": title, "body": "Clicking it has no effect", "model": "ann"}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_history_is_scoped_to_the_creating_browser(client):
    a_id = _predict(client, A, "Issue from browser A")
    _predict(client, B, "Issue from browser B")
    a_items = client.get("/api/predictions", headers=A).json()["items"]
    assert [i["title"] for i in a_items] == ["Issue from browser A"]
    assert client.get(f"/api/predictions/{a_id}", headers=B).status_code == 404
    assert client.get(f"/api/predictions/{a_id}", headers=A).status_code == 200


def test_other_browsers_cannot_delete(client):
    a_id = _predict(client, A)
    assert client.delete(f"/api/predictions/{a_id}", headers=B).status_code == 404
    assert client.get(f"/api/predictions/{a_id}", headers=A).status_code == 200
    assert client.delete(f"/api/predictions/{a_id}", headers=A).status_code == 200


def test_analytics_and_csv_are_scoped(client):
    _predict(client, A)
    _predict(client, A)
    _predict(client, B)
    assert client.get("/api/analytics", headers=A).json()["total_predictions"] == 2
    assert client.get("/api/analytics", headers=B).json()["total_predictions"] == 1
    csv_b = client.get("/api/export/csv", headers=B).text.strip().splitlines()
    assert len(csv_b) == 2  # header + one row


def test_only_hash_of_client_id_is_stored(client):
    pid = _predict(client, A)
    with client.app.state.session_factory() as db:
        from app.db.models import Prediction
        owner = db.get(Prediction, pid).owner
    assert owner and len(owner) == 64 and "browser" not in owner


def test_malformed_client_id_rejected(client):
    r = client.get("/api/predictions", headers={"X-Client-Id": "bad id!"})
    assert r.status_code == 400 and r.json()["error"]["code"] == "bad_request"


NO_ID = {"X-Client-Id": ""}


def test_requests_without_client_id_are_rejected(client):
    pid = _predict(client, A)
    calls = [
        ("post", "/api/predict", {"json": {"title": "Anonymous attempt", "model": "ann"}}),
        ("get", "/api/predictions", {}),
        ("get", f"/api/predictions/{pid}", {}),
        ("delete", f"/api/predictions/{pid}", {}),
        ("get", "/api/analytics", {}),
        ("get", "/api/export/csv", {}),
    ]
    for method, url, kw in calls:
        r = getattr(client, method)(url, headers=NO_ID, **kw)
        assert r.status_code == 401, (method, url, r.status_code)
        assert r.json()["error"]["code"] == "missing_client_id"
    # nothing was created or deleted
    assert client.get("/api/predictions", headers=A).json()["total"] == 1


def test_public_endpoints_need_no_client_id(client):
    for url in ("/api/health", "/api/models", "/api/metrics", "/api/dataset/statistics"):
        assert client.get(url, headers=NO_ID).status_code == 200, url


def test_client_id_header_is_documented_in_openapi(client):
    params = client.get("/openapi.json").json()["paths"]["/api/predict"]["post"]["parameters"]
    assert any(p["name"] == "X-Client-Id" and p["in"] == "header" for p in params)


def test_spoofed_forwarded_for_does_not_bypass_rate_limit(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'sp.db'}", predict_rate_limit_per_minute=3, trusted_proxy_hops=1)
    with TestClient(create_app(settings, engine=engine), headers=A) as c:
        body = {"title": "Spoof check", "model": "ann"}
        codes = []
        for i in range(5):
            # attacker rotates the left-most entry; the proxy appends the real IP (same each time)
            codes.append(c.post("/api/predict", json=body, headers={"X-Forwarded-For": f"10.0.0.{i}, 203.0.113.7"}).status_code)
        assert codes == [201, 201, 201, 429, 429]
        # a different real client (different proxy-appended IP) is unaffected
        assert c.post("/api/predict", json=body, headers={"X-Forwarded-For": "10.9.9.9, 198.51.100.4"}).status_code == 201


def test_forwarded_for_ignored_without_trusted_proxy(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'np.db'}", predict_rate_limit_per_minute=2, trusted_proxy_hops=0)
    with TestClient(create_app(settings, engine=engine), headers=A) as c:
        body = {"title": "No proxy", "model": "ann"}
        codes = [c.post("/api/predict", json=body, headers={"X-Forwarded-For": f"1.2.3.{i}"}).status_code for i in range(3)]
        assert codes == [201, 201, 429]


def test_global_rate_limit_backstop(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'gl.db'}", predict_rate_limit_per_minute=100,
                        predict_global_rate_limit_per_minute=2, trusted_proxy_hops=1)
    with TestClient(create_app(settings, engine=engine), headers=A) as c:
        body = {"title": "Global cap", "model": "ann"}
        codes = [c.post("/api/predict", json=body, headers={"X-Forwarded-For": f"198.51.100.{i}"}).status_code for i in range(3)]
        assert codes == [201, 201, 429]


def test_predict_rate_limit(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'rl.db'}", predict_rate_limit_per_minute=2)
    with TestClient(create_app(settings, engine=engine), headers=A) as c:
        body = {"title": "Rate limit check", "model": "ann"}
        assert c.post("/api/predict", json=body).status_code == 201
        assert c.post("/api/predict", json=body).status_code == 201
        r = c.post("/api/predict", json=body)
        assert r.status_code == 429
        assert r.json()["error"]["code"] == "rate_limited"
        assert int(r.headers["retry-after"]) >= 1


def test_legacy_database_gets_owner_column(engine, tmp_path):
    import sqlite3
    db = tmp_path / "legacy.db"
    con = sqlite3.connect(db)
    con.execute("CREATE TABLE predictions (id INTEGER PRIMARY KEY, created_at DATETIME, title VARCHAR(300), body TEXT, model_name VARCHAR(16), priority VARCHAR(16), priority_confidence FLOAT, severity VARCHAR(16), severity_confidence FLOAT, category VARCHAR(24), category_confidence FLOAT, probabilities JSON, recommended_team VARCHAR(64), inference_ms FLOAT, tokens JSON)")
    con.commit(); con.close()
    with TestClient(create_app(Settings(database_url=f"sqlite:///{db}"), engine=engine), headers=A) as c:
        assert c.post("/api/predict", json={"title": "After migration", "model": "ann"}).status_code == 201


def test_configured_client_ip_header_is_used(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'ch.db'}", predict_rate_limit_per_minute=2,
                        trusted_proxy_hops=1, client_ip_header="CF-Connecting-IP")
    with TestClient(create_app(settings, engine=engine), headers=A) as c:
        body = {"title": "Edge header", "model": "ann"}
        codes = [c.post("/api/predict", json=body, headers={"CF-Connecting-IP": "203.0.113.9",
                                                             "X-Forwarded-For": f"10.0.0.{i}"}).status_code for i in range(3)]
        assert codes == [201, 201, 429]


def test_debug_endpoint_hidden_by_default(client):
    assert client.get("/api/debug/ip-headers").status_code == 404
