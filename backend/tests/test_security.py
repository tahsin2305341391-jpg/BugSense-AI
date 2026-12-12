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
    assert client.get("/api/predictions").json()["total"] == 0          # no id -> only unowned rows
    assert client.get(f"/api/predictions/{a_id}", headers=B).status_code == 404
    assert client.get(f"/api/predictions/{a_id}", headers=A).status_code == 200


def test_other_browsers_cannot_delete(client):
    a_id = _predict(client, A)
    assert client.delete(f"/api/predictions/{a_id}", headers=B).status_code == 404
    assert client.delete(f"/api/predictions/{a_id}").status_code == 404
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


def test_predict_rate_limit(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'rl.db'}", predict_rate_limit_per_minute=2)
    with TestClient(create_app(settings, engine=engine)) as c:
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
    with TestClient(create_app(Settings(database_url=f"sqlite:///{db}"), engine=engine)) as c:
        assert c.post("/api/predict", json={"title": "After migration", "model": "ann"}).status_code == 201
