import os
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
sys.path.insert(0, str(BACKEND))
# Keep import-time default app away from the real DB.
os.environ.setdefault("BUGSENSE_DATABASE_URL", "sqlite:///:memory:")

from fastapi.testclient import TestClient  # noqa: E402

from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.ml.engine import InferenceEngine  # noqa: E402

MODEL_DIR = REPO / "models"
HAVE_ARTIFACTS = (MODEL_DIR / "best_ann.pt").is_file() and (MODEL_DIR / "best_textcnn.pt").is_file()
requires_artifacts = pytest.mark.skipif(not HAVE_ARTIFACTS, reason="Trained checkpoints not present in models/")


@pytest.fixture(scope="session")
def engine():
    if not HAVE_ARTIFACTS:
        pytest.skip("Trained checkpoints not present in models/")
    eng = InferenceEngine(MODEL_DIR).load()
    assert not eng.errors, eng.errors
    return eng


@pytest.fixture()
def client(engine, tmp_path):
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'test.db'}", cors_origins="http://localhost:5173")
    with TestClient(create_app(settings, engine=engine), headers={"X-Client-Id": "test-client-0000000001"}) as c:
        yield c
