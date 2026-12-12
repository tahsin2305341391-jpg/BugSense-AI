#!/usr/bin/env python3
"""Verify trained model artifacts before running or deploying the backend.

Checks every required file exists, is not a Git LFS pointer, and matches the
SHA-256 checksums recorded in models/SHA256SUMS. Standard library only.

Usage:  python scripts/verify_artifacts.py [models_dir]
Exit code 0 = OK, 1 = problem (message printed).
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

REQUIRED = ["best_ann.pt", "best_textcnn.pt", "vocabulary.json", "model_config.json"]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    model_dir = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "models")
    problems: list[str] = []
    for name in REQUIRED:
        p = model_dir / name
        if not p.is_file():
            problems.append(f"MISSING  {p}")
            continue
        head = p.read_bytes()[:64]
        if head.startswith(b"version https://git-lfs"):
            problems.append(f"LFS-POINTER {p} (run `git lfs pull` or use scripts/fetch_artifacts.py)")
    sums_file = model_dir / "SHA256SUMS"
    if sums_file.is_file() and not problems:
        for line in sums_file.read_text().splitlines():
            if not line.strip():
                continue
            digest, name = line.split(maxsplit=1)
            p = model_dir / name.strip()
            if p.is_file() and sha256(p) != digest:
                problems.append(f"CHECKSUM MISMATCH {p}")
    if not problems:
        cfg = json.loads((model_dir / "model_config.json").read_text())
        vocab_len = len(json.loads((model_dir / "vocabulary.json").read_text()))
        if vocab_len != cfg.get("vocab_size"):
            problems.append(f"vocabulary.json has {vocab_len} tokens, config says {cfg.get('vocab_size')}")
    if problems:
        print("Model artifact verification FAILED:")
        for pr in problems:
            print("  -", pr)
        return 1
    print(f"Model artifacts OK in {model_dir}")
    for name in REQUIRED:
        print(f"  {name:20s} {(model_dir / name).stat().st_size / 1e6:7.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
