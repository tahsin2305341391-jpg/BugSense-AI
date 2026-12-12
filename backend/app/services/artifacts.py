"""Reads experiment artifacts (metrics, histories, confusion matrices, dataset stats).

Only data present in the supplied artifacts is returned. Missing files are
reported in an ``unavailable`` list instead of being filled with placeholders.
"""
from __future__ import annotations

import csv
import json
from functools import lru_cache
from pathlib import Path

from ..ml.architectures import ARCHITECTURE_INFO


def _read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None


def _read_csv(path: Path) -> list[dict] | None:
    if not path.is_file():
        return None
    with path.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    out = []
    for r in rows:
        conv = {}
        for k, v in r.items():
            try:
                conv[k] = int(v) if k == "epoch" else float(v)
            except (TypeError, ValueError):
                conv[k] = v
        out.append(conv)
    return out


class ArtifactStore:
    def __init__(self, results_dir: Path, reports_dir: Path, model_dir: Path):
        self.results_dir, self.reports_dir, self.model_dir = results_dir, reports_dir, model_dir

    @lru_cache(maxsize=1)
    def metrics(self) -> dict:
        summary = _read_json(self.reports_dir / "experiment_summary.json")
        comparison = _read_csv(self.results_dir / "model_comparison.csv")
        cms = _read_json(self.results_dir / "confusion_matrices.json")
        reports = _read_json(self.results_dir / "classification_reports.json")
        unavailable = [n for n, v in {
            "experiment_summary.json": summary, "model_comparison.csv": comparison,
            "confusion_matrices.json": cms, "classification_reports.json": reports,
        }.items() if v is None]

        models = {}
        for name in ("ann", "textcnn"):
            hist = _read_csv(self.results_dir / f"{name}_training_history.csv")
            if hist is None:
                unavailable.append(f"{name}_training_history.csv")
            models[name] = {
                **ARCHITECTURE_INFO[name],
                "test_metrics": (summary or {}).get(f"{name}_test_metrics"),
                "best_validation_mean_macro_f1": (summary or {}).get(f"{name}_best_validation_mean_macro_f1"),
                "history": hist,
                "confusion_matrices": (cms or {}).get("matrices", {}).get(name),
                "classification_report": (reports or {}).get(name),
                "images": {
                    "training_curves": f"/api/results/{name}_training_curves.png",
                    "confusion_matrices": {t: f"/api/results/{name}_{t}_confusion_matrix.png" for t in ("priority", "severity", "issue_category")},
                },
            }
        return {
            "selected_model": (summary or {}).get("selected_model"),
            "selection_basis": "Highest validation mean macro-F1 (notebook cell 26)",
            "evaluation_split": "Held-out test set (23,016 issues from repositories unseen in training)",
            "comparison": comparison,
            "labels": (cms or {}).get("labels"),
            "confusion_matrix_source": (cms or {}).get("source"),
            "models": models,
            "unavailable": unavailable,
        }

    @lru_cache(maxsize=1)
    def dataset_statistics(self) -> dict | None:
        return _read_json(self.results_dir / "dataset_statistics.json")

    def model_config(self) -> dict | None:
        return _read_json(self.model_dir / "model_config.json")
