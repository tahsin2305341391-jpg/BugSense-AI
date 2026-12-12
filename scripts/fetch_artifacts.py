#!/usr/bin/env python3
"""Install model artifacts from the Colab export ZIP (local file or URL).

The ZIP produced by the notebook (BugSense_AI_Model_Artifacts.zip) contains
models/, results/ and reports/ folders. This script extracts them into the
repository root and then runs verify_artifacts.py.

Usage:
    python scripts/fetch_artifacts.py path/to/BugSense_AI_Model_Artifacts.zip
    python scripts/fetch_artifacts.py https://github.com/<user>/BugSense-AI/releases/download/v1.0/BugSense_AI_Model_Artifacts.zip
    MODEL_ARTIFACTS_URL=<url> python scripts/fetch_artifacts.py

Existing files are kept unless --force is given. Standard library only.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ALLOWED_TOP = {"models", "results", "reports"}


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    src = args[0] if args else os.environ.get("MODEL_ARTIFACTS_URL")
    if not src:
        print(__doc__)
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        zpath = Path(tmp) / "artifacts.zip"
        if src.startswith(("http://", "https://")):
            print(f"Downloading {src} ...")
            urllib.request.urlretrieve(src, zpath)  # noqa: S310 - user-supplied URL by design
        else:
            shutil.copy(src, zpath)
        with zipfile.ZipFile(zpath) as zf:
            for info in zf.infolist():
                parts = Path(info.filename).parts
                if info.is_dir() or not parts or parts[0] not in ALLOWED_TOP or ".." in parts:
                    continue
                dest = ROOT.joinpath(*parts)
                if dest.exists() and not force:
                    print(f"  keep     {dest.relative_to(ROOT)}")
                    continue
                dest.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(info) as fsrc, dest.open("wb") as fdst:
                    shutil.copyfileobj(fsrc, fdst)
                print(f"  extract  {dest.relative_to(ROOT)}")
    return subprocess.call([sys.executable, str(ROOT / "scripts" / "verify_artifacts.py"), str(ROOT / "models")])


if __name__ == "__main__":
    sys.exit(main())
