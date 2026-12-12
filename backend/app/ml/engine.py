"""Inference engine: loads artifacts once, validates them, runs CPU inference.

If any artifact is missing or incompatible, ``ModelArtifactError`` is raised and
recorded; the API then returns HTTP 503 for predictions. There is no mock or
fallback prediction path anywhere in this codebase.
"""
from __future__ import annotations

import json
import os
import logging
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path

import torch

from .architectures import ARCHITECTURES
from .preprocessing import build_text, class_lists, encode_text, recommend_team, token_stats

log = logging.getLogger("bugsense.ml")

REQUIRED_CONFIG_KEYS = ("max_len", "vocab_size", "embedding_dim", "priority_classes", "severity_classes", "category_classes")
EXPECTED_CLASSES = {
    "priority_classes": ["low", "medium", "high"],
    "severity_classes": ["minor", "major", "critical"],
    "category_classes": ["bug", "feature", "question", "documentation", "other"],
}
TASKS = ("priority", "severity", "issue_category")


class ModelArtifactError(RuntimeError):
    """Raised when trained artifacts are missing or incompatible."""


@dataclass
class LoadedModel:
    name: str
    module: torch.nn.Module
    checkpoint_path: Path
    parameters: int


@dataclass
class InferenceEngine:
    model_dir: Path
    config: dict = field(default_factory=dict)
    vocab: dict = field(default_factory=dict)
    models: dict[str, LoadedModel] = field(default_factory=dict)
    errors: dict[str, str] = field(default_factory=dict)
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    # ------------------------------------------------------------------ loading
    def load(self) -> "InferenceEngine":
        torch.set_num_threads(max(1, min(int(os.environ.get("OMP_NUM_THREADS", "2")), torch.get_num_threads())))
        try:
            self._load_config_and_vocab()
        except ModelArtifactError as exc:
            self.errors["artifacts"] = str(exc)
            log.error("Artifact error: %s", exc)
            return self
        for name in ARCHITECTURES:
            try:
                self.models[name] = self._load_model(name)
                log.info("Loaded %s (%s parameters)", name, f"{self.models[name].parameters:,}")
            except ModelArtifactError as exc:
                self.errors[name] = str(exc)
                log.error("Model %s unavailable: %s", name, exc)
        return self

    def _load_config_and_vocab(self) -> None:
        cfg_path = self.model_dir / "model_config.json"
        vocab_path = self.model_dir / "vocabulary.json"
        for p in (cfg_path, vocab_path):
            if not p.is_file():
                raise ModelArtifactError(f"Required artifact not found: {p}. See README › 'Supplying model artifacts'.")
        try:
            self.config = json.loads(cfg_path.read_text(encoding="utf-8"))
            self.vocab = json.loads(vocab_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise ModelArtifactError(f"Corrupt JSON artifact: {exc}") from exc
        missing = [k for k in REQUIRED_CONFIG_KEYS if k not in self.config]
        if missing:
            raise ModelArtifactError(f"model_config.json missing keys: {missing}")
        for key, expected in EXPECTED_CLASSES.items():
            if list(self.config[key]) != expected:
                raise ModelArtifactError(f"{key} is {self.config[key]}, expected {expected} (class order must match training)")
        if len(self.vocab) != self.config["vocab_size"]:
            raise ModelArtifactError(f"Vocabulary has {len(self.vocab)} entries but config says {self.config['vocab_size']}")
        if self.vocab.get("<PAD>") != 0 or self.vocab.get("<UNK>") != 1:
            raise ModelArtifactError("Vocabulary must map <PAD>→0 and <UNK>→1")

    def _load_model(self, name: str) -> LoadedModel:
        path = self.model_dir / f"best_{name}.pt"
        if not path.is_file():
            raise ModelArtifactError(f"Checkpoint not found: {path}")
        if path.stat().st_size < 1024:
            raise ModelArtifactError(f"Checkpoint {path.name} is only {path.stat().st_size} bytes — likely a Git LFS pointer, not real weights.")
        try:
            ckpt = torch.load(path, map_location="cpu", weights_only=True)
        except Exception as exc:  # noqa: BLE001
            raise ModelArtifactError(f"Could not read {path.name}: {exc}") from exc
        state = ckpt.get("state_dict") if isinstance(ckpt, dict) else None
        if state is None:
            raise ModelArtifactError(f"{path.name} has no 'state_dict' key (expected notebook checkpoint format)")
        module = ARCHITECTURES[name](self.config["vocab_size"], emb_dim=self.config["embedding_dim"])
        try:
            module.load_state_dict(state, strict=True)
        except RuntimeError as exc:
            raise ModelArtifactError(f"{path.name} does not match the {name} architecture: {exc}") from exc
        module.eval()
        params = sum(p.numel() for p in module.parameters())
        return LoadedModel(name=name, module=module, checkpoint_path=path, parameters=params)

    # ---------------------------------------------------------------- status
    @property
    def ready(self) -> bool:
        return bool(self.models)

    def available(self) -> list[str]:
        return sorted(self.models)

    # ------------------------------------------------------------- inference
    def predict(self, title: str, body: str, model_name: str) -> dict:
        if model_name not in self.models:
            reason = self.errors.get(model_name) or self.errors.get("artifacts") or "model not loaded"
            raise ModelArtifactError(f"Model '{model_name}' is unavailable: {reason}")
        loaded = self.models[model_name]
        max_len = int(self.config["max_len"])
        text = build_text(title, body)
        ids = torch.tensor([encode_text(text, self.vocab, max_len)], dtype=torch.long)
        names = class_lists(self.config)

        start = time.perf_counter()
        with self._lock, torch.inference_mode():
            loaded.module.eval()
            logits = loaded.module(ids)
            probs = {t: torch.softmax(logits[t], dim=1)[0].tolist() for t in TASKS}
        elapsed_ms = (time.perf_counter() - start) * 1000

        result: dict = {}
        for task in TASKS:
            p = probs[task]
            idx = max(range(len(p)), key=p.__getitem__)
            result[task] = {
                "prediction": names[task][idx],
                "confidence": float(p[idx]),
                "probabilities": {names[task][i]: float(p[i]) for i in range(len(p))},
            }
        result["recommended_team"] = recommend_team(result["issue_category"]["prediction"], text)
        result["inference_ms"] = round(elapsed_ms, 3)
        result["model"] = model_name
        result["tokens"] = token_stats(text, self.vocab, max_len)
        return result
