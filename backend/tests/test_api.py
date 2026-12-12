"""Integration tests for the HTTP API (real models, temporary SQLite DB)."""
import csv
import io

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.ml.engine import InferenceEngine


def _predict(client, title="Server returns 500 on login", body="POST /api/login fails with database timeout", model="ann"):
    r = client.post("/api/predict", json={"title": title, "body": body, "model": model})
    assert r.status_code == 201, r.text
    return r.json()


def test_health(client):
    r = client.get("/api/health").json()
    assert r["status"] == "ok"
    assert r["models_loaded"] == ["ann", "textcnn"]
    assert r["database"] == "ok"


def test_models_endpoint(client):
    r = client.get("/api/models").json()
    names = {m["name"]: m for m in r["models"]}
    assert names["ann"]["loaded"] and names["textcnn"]["loaded"]
    assert names["ann"]["selected"] is True
    assert r["selected_model"] == "ann"
    assert round(names["ann"]["test_metrics"]["priority_accuracy"], 4) == 0.6050


def test_metrics_use_real_artifacts(client):
    r = client.get("/api/metrics").json()
    assert r["unavailable"] == []
    ann = r["models"]["ann"]
    assert round(ann["test_metrics"]["mean_macro_f1"], 4) == 0.3643
    assert round(r["models"]["textcnn"]["test_metrics"]["mean_macro_f1"], 4) == 0.3101
    assert len(ann["history"]) == 3
    assert ann["confusion_matrices"]["priority"][0] == [13239, 3853, 3564]


def test_dataset_statistics(client):
    r = client.get("/api/dataset/statistics").json()
    assert r["rows"]["raw"] == 114073
    assert r["splits"]["train"] + r["splits"]["validation"] + r["splits"]["test"] == 114073
    assert sum(r["label_distribution_full"]["priority"].values()) == 114073


def test_result_image_whitelist(client):
    assert client.get("/api/results/ann_training_curves.png").status_code == 200
    assert client.get("/api/results/..%2Fmodels%2Fbest_ann.pt").status_code == 404


def test_predict_persists_and_returns_full_payload(client):
    p = _predict(client)
    assert p["id"] >= 1 and p["model"] == "ann"
    assert p["team_assignment_method"] == "rule-based"
    assert p["recommended_team"]
    assert set(p["priority"]["probabilities"]) == {"low", "medium", "high"}
    assert p["tokens"]["tokens_used"] > 0
    got = client.get(f"/api/predictions/{p['id']}").json()
    assert got["priority"] == p["priority"] and got["title"] == p["title"]


def test_predict_textcnn(client):
    assert _predict(client, model="textcnn")["model"] == "textcnn"


def test_predict_validation_errors_are_structured(client):
    r = client.post("/api/predict", json={"title": "  ", "model": "ann"})
    assert r.status_code == 422
    err = r.json()["error"]
    assert err["code"] == "validation_error" and err["details"]
    r = client.post("/api/predict", json={"title": "Valid title", "model": "bert"})
    assert r.status_code == 422
    r = client.post("/api/predict", json={"title": "x" * 301})
    assert r.status_code == 422


def test_list_filter_sort_paginate(client):
    for i in range(7):
        _predict(client, title=f"Issue number {i} crash", model="ann" if i % 2 else "textcnn")
    page = client.get("/api/predictions", params={"page_size": 3}).json()
    assert page["total"] == 7 and page["pages"] == 3 and len(page["items"]) == 3
    assert client.get("/api/predictions", params={"model": "ann"}).json()["total"] == 3
    assert client.get("/api/predictions", params={"q": "number 4"}).json()["total"] == 1
    asc = client.get("/api/predictions", params={"sort": "created_at", "order": "asc"}).json()["items"]
    assert asc[0]["title"] == "Issue number 0 crash"
    some_cat = page["items"][0]["category"]
    filtered = client.get("/api/predictions", params={"category": some_cat}).json()
    assert all(i["category"] == some_cat for i in filtered["items"])
    assert client.get("/api/predictions", params={"priority": "urgent"}).status_code == 422


def test_delete(client):
    p = _predict(client)
    assert client.delete(f"/api/predictions/{p['id']}").json() == {"deleted": p["id"]}
    r = client.get(f"/api/predictions/{p['id']}")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
    assert client.delete(f"/api/predictions/{p['id']}").status_code == 404


def test_analytics_reflect_database(client):
    empty = client.get("/api/analytics").json()
    assert empty["total_predictions"] == 0 and empty["avg_inference_ms"] is None
    a = _predict(client)
    _predict(client, model="textcnn")
    r = client.get("/api/analytics").json()
    assert r["total_predictions"] == 2
    assert r["by_model"] == {"ann": 1, "textcnn": 1}
    assert sum(r["priority"].values()) == 2
    assert r["daily"][-1]["count"] == 2
    assert r["recent"][-1]["id"] == a["id"]


def test_csv_export(client):
    _predict(client, title='Title with "quotes", commas')
    r = client.get("/api/export/csv")
    assert r.status_code == 200 and "attachment" in r.headers["content-disposition"]
    rows = list(csv.DictReader(io.StringIO(r.text)))
    assert len(rows) == 1 and rows[0]["title"] == 'Title with "quotes", commas'
    assert "recommended_team_rule_based" in rows[0]


def test_cors_header(client):
    r = client.options("/api/predict", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"})
    assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_missing_models_return_503_not_mock(tmp_path):
    eng = InferenceEngine(tmp_path / "nothing").load()
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'x.db'}")
    with TestClient(create_app(settings, engine=eng), headers={"X-Client-Id": "test-client-0000000002"}) as c:
        assert c.get("/api/health").json()["status"] == "unavailable"
        r = c.post("/api/predict", json={"title": "Some bug title", "model": "ann"})
        assert r.status_code == 503
        assert r.json()["error"]["code"] == "model_unavailable"
        assert c.get("/api/predictions").json()["total"] == 0
