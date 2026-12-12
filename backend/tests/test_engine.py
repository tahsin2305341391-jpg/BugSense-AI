"""Model-loading and inference tests against the real trained checkpoints."""
import json
import math
import shutil

import pytest

from app.ml.engine import InferenceEngine, ModelArtifactError
from tests.conftest import MODEL_DIR, requires_artifacts

# Exact output recorded in the training notebook (cell 31) for the selected ANN model.
GOLDEN_TITLE = "Application crashes after clicking the login button"
GOLDEN_BODY = "The app closes every time I submit valid login credentials."
GOLDEN = {
    "priority": {"low": 0.6814116835594177, "medium": 0.26156967878341675, "high": 0.05701863765716553},
    "severity": {"minor": 0.004899622872471809, "major": 0.004328419920057058, "critical": 0.990772008895874},
    "issue_category": {"bug": 0.9733030796051025, "feature": 0.0012758668744936585, "question": 0.007089944556355476,
                       "documentation": 0.004039152525365353, "other": 0.014292015694081783},
}


@requires_artifacts
def test_both_checkpoints_load_strictly(engine):
    assert engine.available() == ["ann", "textcnn"]
    assert engine.models["ann"].parameters == 3_890_891      # notebook cell 16 output
    assert engine.models["textcnn"].parameters == 4_137_035  # notebook cell 16 output
    for m in engine.models.values():
        assert not m.module.training, "model must be in eval mode"


@requires_artifacts
def test_ann_reproduces_notebook_output_exactly(engine):
    r = engine.predict(GOLDEN_TITLE, GOLDEN_BODY, "ann")
    for task, probs in GOLDEN.items():
        for cls, p in probs.items():
            assert r[task]["probabilities"][cls] == pytest.approx(p, abs=1e-6), (task, cls)
    assert r["priority"]["prediction"] == "low"
    assert r["severity"]["prediction"] == "critical"
    assert r["issue_category"]["prediction"] == "bug"
    assert r["recommended_team"] == "Frontend Engineering + QA"


@requires_artifacts
@pytest.mark.parametrize("model", ["ann", "textcnn"])
def test_probabilities_are_valid_distributions(engine, model):
    r = engine.predict("Docs typo in README", "The installation section has a broken link", model)
    for task, n in (("priority", 3), ("severity", 3), ("issue_category", 5)):
        probs = r[task]["probabilities"]
        assert len(probs) == n
        assert math.isclose(sum(probs.values()), 1.0, abs_tol=1e-5)
        assert r[task]["confidence"] == max(probs.values())
        assert r[task]["prediction"] == max(probs, key=probs.get)
    assert r["inference_ms"] > 0


@requires_artifacts
def test_inference_is_deterministic(engine):
    a = engine.predict("Memory leak in worker", "RSS grows forever", "textcnn")
    b = engine.predict("Memory leak in worker", "RSS grows forever", "textcnn")
    assert a["priority"]["probabilities"] == b["priority"]["probabilities"]


def test_missing_artifacts_are_reported(tmp_path):
    eng = InferenceEngine(tmp_path).load()
    assert not eng.ready
    assert "artifacts" in eng.errors and "not found" in eng.errors["artifacts"]
    with pytest.raises(ModelArtifactError):
        eng.predict("title", "", "ann")


@requires_artifacts
def test_lfs_pointer_checkpoint_is_rejected(tmp_path):
    for f in ("model_config.json", "vocabulary.json", "best_textcnn.pt"):
        shutil.copy(MODEL_DIR / f, tmp_path / f)
    (tmp_path / "best_ann.pt").write_text("version https://git-lfs.github.com/spec/v1\noid sha256:abc\n")
    eng = InferenceEngine(tmp_path).load()
    assert "ann" in eng.errors and "LFS" in eng.errors["ann"]
    assert eng.available() == ["textcnn"]


@requires_artifacts
def test_wrong_class_order_is_rejected(tmp_path):
    cfg = json.loads((MODEL_DIR / "model_config.json").read_text())
    cfg["priority_classes"] = ["high", "medium", "low"]
    (tmp_path / "model_config.json").write_text(json.dumps(cfg))
    shutil.copy(MODEL_DIR / "vocabulary.json", tmp_path / "vocabulary.json")
    eng = InferenceEngine(tmp_path).load()
    assert "class order" in eng.errors["artifacts"]
