# BugSense AI

**Deep Learning-Based Intelligent Software Bug Classification and Issue Triage System**

BugSense AI classifies GitHub issues with two trained PyTorch models — a multi-task **ANN** and a **TextCNN** — predicting **priority** (low / medium / high), **severity** (minor / major / critical) and **issue category** (bug / feature / question / documentation / other). A FastAPI backend serves the real checkpoints on CPU; a React dashboard shows predictions, history, model comparisons and dataset analytics.

*Machine Learning II course project* — Tahsin ([@tahsin2305341391-jpg](https://github.com/tahsin2305341391-jpg)) and Tasmim Jewel Joya ([@joya2305341509-lab](https://github.com/joya2305341509-lab), ID 232-35-509).

## Live deployment

| | URL |
|---|---|
| **Website** | **https://bugsense-ai-swart.vercel.app** |
| Backend API | https://bugsense-ai-api-48e6.onrender.com |
| API docs (Swagger) | https://bugsense-ai-api-48e6.onrender.com/docs |
| Health check | https://bugsense-ai-api-48e6.onrender.com/api/health |
| Trained model release | https://github.com/tahsin2305341391-jpg/BugSense-AI/releases/tag/v1.0.0 |

Frontend on **Vercel Hobby**, backend on **Render Free** (Singapore, Python 3.12.8, CPU-only PyTorch 2.15). The backend sleeps after inactivity, so the **first request can take about a minute** while it wakes up.

> **Prediction history is not permanent.** Render Free has no persistent disk: the SQLite file lives in `/tmp` and is wiped on every restart, redeploy or spin-down. Treat history as a per-session demo feature.

![Landing page](docs/screenshots/landing.jpg)

| Overview dashboard | Prediction Studio |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Studio](docs/screenshots/studio.jpg) |

---

## Contents

- [Live deployment](#live-deployment)
- [Results](#results)
- [Verified live test results](#verified-live-test-results)
- [Privacy and abuse protection](#privacy-and-abuse-protection)
- [Important limitations](#important-limitations)
- [Features](#features)
- [Repository structure](#repository-structure)
- [Local setup (Apple Silicon, low disk)](#local-setup-apple-silicon-low-disk)
- [Cloud development alternative](#cloud-development-alternative)
- [Supplying model artifacts](#supplying-model-artifacts)
- [Running tests](#running-tests)
- [Deployment](#deployment)
- [API reference](#api-reference)
- [Environment variables](#environment-variables)
- [How inference matches training](#how-inference-matches-training)
- [Team and Git workflow](#team-and-git-workflow)
- [AI assistance and authorship](#ai-assistance-and-authorship)

---

## Results

Held-out **test set: 23,016 issues** from repositories never seen in training. Values are read directly from `reports/experiment_summary.json`.

| Model | Priority acc. | Severity acc. | Category acc. | Priority F1 | Severity F1 | Category F1 | **Mean macro-F1** |
|---|---|---|---|---|---|---|---|
| **ANN** (selected) | 60.50% | 55.68% | 47.18% | 33.14% | 50.42% | 25.73% | **36.43%** |
| TextCNN | 32.92% | 53.88% | 21.95% | 23.56% | 50.21% | 19.27% | 31.01% |

The ANN was selected by best **validation** mean macro-F1 (37.76% vs 34.29%). Both models early-stopped after 3 epochs; the epoch-1 checkpoint was best for both.

**Dataset** — [victor-betus/github-issues-dataset](https://huggingface.co/datasets/victor-betus/github-issues-dataset): 114,073 issues from 68 repositories. Repository-grouped split: 73,932 train / 17,125 validation / 23,016 test, zero repository overlap.

## Verified live test results

Run against the deployed services on 12 Dec 2026 with synthetic issues only.

**ANN — reproduces the notebook exactly.** Input: *"Application crashes after clicking the login button"* / *"The app closes every time I submit valid login credentials."*

| Task | Prediction | Class probabilities (live API) |
|---|---|---|
| Priority | **Low** | low 68.14% · medium 26.16% · high 5.70% |
| Severity | **Critical** | minor 0.49% · major 0.43% · critical 99.08% |
| Category | **Bug** | bug 97.33% · feature 0.13% · question 0.71% · documentation 0.40% · other 1.43% |

These match the probabilities printed in the training notebook's final cell, which confirms that the real trained weights and training-identical preprocessing are running in production. Rule-based team: *Frontend Engineering + QA*. Inference ≈ 1 ms.

**More live predictions**

| Model | Issue (synthetic) | Priority | Severity | Category | Rule-based team |
|---|---|---|---|---|---|
| TextCNN | Same login-crash issue | Medium 34.95% | Major 43.27% | Documentation 27.10% | Documentation Team |
| ANN | Server returns 500 when uploading files larger than 10MB | Low 42.6% | Critical 96.8% | Bug 55.8% | Backend Engineering + QA |
| TextCNN | Add support for dark mode in the settings page | High 47.0% | Major 54.8% | Feature 69.0% | Product Engineering Team |
| ANN | Broken link in installation documentation | Low 85.0% | Critical 59.8% | Documentation 97.4% | Documentation Team |
| TextCNN | How do I configure a proxy for the CLI? | High 36.9% | Major 46.6% | Feature 28.1% | Product Engineering Team |

The TextCNN's flatter, less accurate outputs are consistent with its weaker test scores (31.0% vs 36.4% mean macro-F1).

**Checklist**

| Area | Result |
|---|---|
| `GET /api/health` | ok — `models_loaded: ["ann", "textcnn"]`, no artifact errors |
| `GET /api/models` | both loaded; 3,890,891 and 4,137,035 parameters (match notebook) |
| `GET /api/metrics`, `/api/dataset/statistics` | real artifact values, nothing missing |
| `POST /api/predict` (ANN, TextCNN) | 201 with full probabilities, tokens, inference time |
| `GET /api/predictions` search / filter / sort, detail, `DELETE` | pass |
| `GET /api/analytics`, `GET /api/export/csv` | pass (CSV readable cross-origin) |
| Website pages: landing, overview, studio, model comparison (charts, curves, confusion matrices, figures), dataset, history, architecture, about | pass, no console errors |
| ANN and TextCNN predictions from the website | pass |
| CORS from the Vercel domain | pass |
| Deep links and page refresh (`/app/models`, `/app/predict`) | pass (SPA rewrite) |
| Dark mode / light mode | pass, persists across refresh |
| Phone width (390 px) | checked on the same build in a headless browser; the live browser window could not be narrowed below 725 px for a live check |
| Requests without `X-Client-Id` | 401 on predict, history, detail, delete, analytics, CSV |
| Another browser's records | list empty, detail 404, delete 404 |
| Rate limit with spoofed `X-Forwarded-For` / `True-Client-IP` | 30 allowed, 31st → 429 (not bypassable) |

## Privacy and abuse protection

The deployed site is public, so:

- **Per-browser history.** The frontend generates a random anonymous id (stored in `localStorage`) and sends it as `X-Client-Id`. The backend stores only its SHA-256 hash. History, details, deletion, analytics and CSV export only ever return the caller's own predictions; other ids get 404. Requests without an id get 401. Clearing site data starts a new, empty history.
- **Rate limiting.** 30 predictions per minute per client IP plus a 300/min global cap. On Render, traffic passes through Cloudflare, which overwrites `CF-Connecting-IP` (a client-supplied one is rejected), so the limiter keys on that header (`BUGSENSE_CLIENT_IP_HEADER=cf-connecting-ip`). This was verified live with spoofed headers.
- Use synthetic or public issue text; don't paste confidential reports into a public demo.

## Important limitations

- These are **experimental baseline models**, not production triage systems.
- **Issue category is a weak label** derived from GitHub label keywords; issues with no matching label become “other”.
- According to the dataset card, **some priority/severity values were inferred by ML models**, not assigned by maintainers.
- Labels are heavily imbalanced (89.4% low priority). Always predicting “low” would score 89.7% priority accuracy on the test set, so **macro-F1 is the meaningful metric**.
- **Confidence = softmax probability** of the predicted class. It shows relative preference, not a calibrated probability of being correct.
- **Team assignment is rule-based** (the notebook's keyword rule applied to the predicted category), not a trained model.
- **Hosting:** Render Free sleeps after inactivity (cold start ≈ 1 minute), has 0.1 CPU / 512 MB RAM, and **loses SQLite history on every restart or redeploy**. Render Free does not expose memory metrics; the service ran through ~75 test predictions without restarts.
- The Render service was created from the public repository URL, so it **does not auto-deploy on push**; use *Manual Deploy* in the Render dashboard after merging backend changes. Vercel deploys `main` automatically.

## Features

| Page | What it does |
|---|---|
| Landing | Product introduction with a triage readout (recorded notebook output, or a live run on click) |
| Overview | Training statistics and live database statistics, clearly separated; distributions; recent predictions |
| Prediction Studio | Title + description + model choice → three predictions with every class probability, inference time, timestamp, rule-based team, the exact token sequence the model saw, copy and Markdown report download |
| Model comparison | Accuracy and macro-F1 charts, train/validation curves, interactive confusion matrices, per-class precision/recall/F1, architecture details, limitations |
| Dataset analytics | Split sizes, label distributions (full set and test set), features, repository-split rationale, preprocessing pipeline |
| History | SQLite-backed list with search, filters (category, priority, severity, model), sorting, pagination, detail view, delete with confirmation, CSV export |
| Architecture | Request flow, ML pipeline, endpoints, reliability rules |
| About | Objectives, academic context, methodology, technologies, team, limitations |

Dark and light themes, collapsible sidebar, responsive down to phone width, skeleton loading, empty states, toast notifications, keyboard focus and reduced-motion support.

**No mock data.** Every prediction comes from the PyTorch checkpoint through `POST /api/predict`. If artifacts are missing or incompatible, the API returns HTTP 503 with the reason and the UI says so.

## Repository structure

```
BugSense-AI/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app factory, middleware, error handlers
│   │   ├── api/routes.py      # All /api endpoints
│   │   ├── ml/
│   │   │   ├── preprocessing.py   # Exact port of the notebook tokenizer/encoder/team rule
│   │   │   ├── architectures.py   # MultiTaskANN, MultiTaskTextCNN (verbatim)
│   │   │   └── engine.py          # Artifact validation, loading, CPU inference
│   │   ├── db/                # SQLAlchemy engine + Prediction model
│   │   ├── services/          # Persistence, analytics, CSV, artifact reader
│   │   ├── core/config.py     # Environment configuration
│   │   └── schemas.py         # Pydantic request/response models
│   ├── tests/                 # pytest: preprocessing, engine (golden output), API
│   ├── requirements.txt / requirements-dev.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/{pages,components,lib,hooks,test}
│   ├── package.json, vite.config.ts, vercel.json, .env.example
├── models/        # vocabulary.json, model_config.json, SHA256SUMS (checkpoints come from the v1.0.0 release)
├── results/       # histories, comparison CSV, figures, confusion_matrices.json, dataset_statistics.json
├── reports/       # experiment_summary.json
├── notebooks/     # Colab training notebook (+ executed copy with outputs)
├── data/          # local SQLite DB lives here (git-ignored); raw dataset is never committed
├── scripts/       # verify_artifacts.py, fetch_artifacts.py, smoke_test.py
├── docs/          # TEAM_GIT_GUIDE.md, screenshots
├── render.yaml, docker-compose.yml, .gitignore
```

## Local setup (Apple Silicon, low disk)

Tested here with Python 3.13, PyTorch 2.15, Node 22. Use **Python 3.11 or 3.12** on your Mac (both have PyTorch wheels). Nothing is retrained locally.

**Disk budget.** Measured in this build: `frontend/node_modules` ≈ 260 MB. The backend virtual environment is mostly PyTorch; the macOS arm64 wheel is CPU-only and typically ≈ 250–350 MB installed (not measured on a Mac). With ~1.2 GB free this fits, but check first and use `--no-cache-dir` so pip does not keep a second copy:

```bash
df -h ~                         # check free space first
```

### 1. Backend

```bash
cd BugSense-AI
python3 scripts/verify_artifacts.py          # checks models/ (stdlib only, no install needed)

cd backend
python3.12 -m venv .venv                     # or python3.11
source .venv/bin/activate
pip install --no-cache-dir -r requirements-dev.txt
cp .env.example .env                         # optional
pytest -q                                    # 45 tests, a few seconds
uvicorn app.main:app --reload --port 8000
```

Open <http://localhost:8000/docs> for the interactive API, or run `python ../scripts/smoke_test.py` in another terminal.

### 2. Frontend

```bash
cd BugSense-AI/frontend
npm ci --no-audit --no-fund
npm run dev                                  # http://localhost:5173 — /api is proxied to :8000
npm test                                     # 16 tests
npm run build                                # production build into dist/
```

To reclaim space later: `rm -rf frontend/node_modules backend/.venv && npm cache clean --force && pip cache purge`.

### With Docker (optional)

```bash
docker compose up --build        # API on :8000, frontend on :5173
```

## Cloud development alternative

If disk space runs out, use **GitHub Codespaces** (free monthly hours for students via GitHub Education): open the repository → **Code → Codespaces → Create codespace**, then run the same backend and frontend commands in the cloud terminal. Ports 8000 and 5173 are forwarded automatically. Nothing is installed on your Mac.

## Supplying model artifacts

The backend needs `models/best_ann.pt`, `models/best_textcnn.pt`, `models/vocabulary.json` and `models/model_config.json`. Three supported ways, in order of reliability:

1. **GitHub Release (used in production).** Render downloads `BugSense_AI_Model_Artifacts.zip` from release v1.0.0 during every build and verifies it against `models/SHA256SUMS`.
2. **Commit them.** The checkpoints are 15.6 MB and 16.6 MB — far below GitHub's 100 MB limit. The current `.gitignore` ignores `*.pt`, so this option needs `!models/best_ann.pt` and `!models/best_textcnn.pt` added to it. *Don't use Git LFS*: Render does not fetch LFS objects by default and would get pointer files (the backend detects this and refuses to start the model, with a clear error).
3. **Any other URL or a local ZIP:**
   ```bash
   python scripts/fetch_artifacts.py https://github.com/tahsin2305341391-jpg/BugSense-AI/releases/download/v1.0.0/BugSense_AI_Model_Artifacts.zip
   ```
   `python scripts/fetch_artifacts.py ~/Downloads/BugSense_AI_Model_Artifacts.zip`

`scripts/verify_artifacts.py` checks presence, LFS pointers, SHA-256 checksums (`models/SHA256SUMS`) and vocabulary size. The Dockerfile and `render.yaml` run it during the build, so a broken deploy fails early instead of serving errors.

## Running tests

| Suite | Command | Result in this build |
|---|---|---|
| Backend (pytest) | `cd backend && pytest -q` | **45 passed** |
| Frontend (Vitest) | `cd frontend && npm test` | **16 passed** |
| Type check | `cd frontend && npx tsc -b` | passes |
| Production build | `cd frontend && npm run build` | passes |
| Live smoke test | `python scripts/smoke_test.py http://localhost:8000` | passes |

Highlights: `test_ann_reproduces_notebook_output_exactly` reloads the ANN and checks that it reproduces the probabilities printed in the notebook's final cell to 1e-6; other tests confirm both checkpoints load with `strict=True`, parameter counts match the notebook (3,890,891 and 4,137,035), missing files / LFS pointers / wrong class order are rejected, and missing models produce HTTP 503 rather than any output.

## Deployment

### What is running

| | Backend | Frontend |
|---|---|---|
| Provider / plan | Render Free web service `bugsense-ai-api` (project *bugsense-ai-api*, Production) | Vercel Hobby project `bugsense-ai` |
| URL | https://bugsense-ai-api-48e6.onrender.com | https://bugsense-ai-swart.vercel.app |
| Source | `main`, repository root | `main`, root directory `frontend` |
| Build | see below | `npm ci` → `npm run build` → `dist/` (Vite preset) |
| Start / health | `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1`, health `/api/health` | static SPA, rewrites in `vercel.json` |

Backend build command (CPU-only PyTorch first, then the app, then the trained models from the GitHub Release, verified by SHA-256):

```bash
pip install --upgrade pip && pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.4,<3" && pip install -r backend/requirements.txt && python scripts/fetch_artifacts.py https://github.com/tahsin2305341391-jpg/BugSense-AI/releases/download/v1.0.0/BugSense_AI_Model_Artifacts.zip
```

Backend environment variables (Render):

| Variable | Value |
|---|---|
| `PYTHON_VERSION` | `3.12.8` |
| `BUGSENSE_ENVIRONMENT` | `production` |
| `BUGSENSE_LOG_LEVEL` | `INFO` |
| `BUGSENSE_DATABASE_URL` | `sqlite:////tmp/bugsense.db` (ephemeral) |
| `BUGSENSE_CORS_ORIGINS` | `https://bugsense-ai-swart.vercel.app` |
| `BUGSENSE_CLIENT_IP_HEADER` | `cf-connecting-ip` |
| `BUGSENSE_TRUSTED_PROXY_HOPS` | `3` |
| `OMP_NUM_THREADS`, `MKL_NUM_THREADS` | `1` |

Frontend environment variable (Vercel): `VITE_API_BASE_URL=https://bugsense-ai-api-48e6.onrender.com` (embedded at build time — redeploy after changing it).

### Redeploying

- **Frontend:** push or merge to `main`; Vercel builds automatically.
- **Backend:** Render dashboard → `bugsense-ai-api` → *Manual Deploy → Deploy latest commit* (or edit an env var, which redeploys).
- **Persistent history** would need a paid Render instance with a disk and `BUGSENSE_DATABASE_URL=sqlite:////var/data/bugsense.db`; not used, to stay on the free plan.
- Check a deployment from any machine with `python scripts/smoke_test.py https://bugsense-ai-api-48e6.onrender.com`.

## API reference

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | `ok` / `degraded` / `unavailable`, loaded models, artifact errors, DB status |
| POST | `/api/predict` | Body `{title, body?, model: "ann"\|"textcnn"}` → predictions, probabilities, rule-based team, inference ms, tokens; stored in SQLite (201) |
| GET | `/api/models` | Model info, load status, parameter counts, test metrics |
| GET | `/api/metrics` | Test metrics, training histories, confusion matrices, classification reports |
| GET | `/api/dataset/statistics` | Dataset counts, splits, label distributions, preprocessing settings |
| GET | `/api/predictions` | `q, category, priority, severity, model, sort, order, page, page_size` |
| GET | `/api/predictions/{id}` | One prediction |
| DELETE | `/api/predictions/{id}` | Delete one prediction |
| GET | `/api/analytics` | Live statistics computed from the database |
| GET | `/api/export/csv` | CSV of predictions (same filters as the list) |

Predict, history, detail, delete, analytics and CSV endpoints require an `X-Client-Id` header (16–64 letters, digits, `-` or `_`); in Swagger, fill it in on each call. Errors always have the shape `{"error": {"code", "message", "details"}}` (`validation_error` 422, `not_found` 404, `model_unavailable` 503).

## Environment variables

**Backend** (prefix `BUGSENSE_`, see `backend/.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `MODEL_DIR` | `models` | Checkpoints, vocabulary, config |
| `RESULTS_DIR` / `REPORTS_DIR` | `results` / `reports` | Experiment artifacts |
| `DATABASE_URL` | `sqlite:///<repo>/data/bugsense.db` | SQLite file |
| `CORS_ORIGINS` | `http://localhost:5173,…` | Comma-separated allowed origins |
| `CORS_ORIGIN_REGEX` | — | e.g. `https://.*\.vercel\.app` |
| `LOG_LEVEL` | `INFO` | Logging level |
| `PREDICT_RATE_LIMIT_PER_MINUTE` | `30` | Per client IP (0 disables) |
| `PREDICT_GLOBAL_RATE_LIMIT_PER_MINUTE` | `300` | All clients together |
| `CLIENT_IP_HEADER` | — | Header the edge proxy overwrites with the real client IP (`cf-connecting-ip` on Render) |
| `TRUSTED_PROXY_HOPS` | `0` | Fallback: count of proxies appending to `X-Forwarded-For` (0 = ignore it) |

**Frontend**: `VITE_API_BASE_URL` — backend URL; empty in development (Vite proxy).

## How inference matches training

Reconstructed from the notebook, not re-designed:

- **Text**: `title.strip() + " " + body.strip()`, whitespace collapsed.
- **Tokenizer**: lower-case, regex `[a-zA-Z_][a-zA-Z0-9_./:+-]*|[0-9]+|[^\s]`, capped at 480 tokens.
- **Encoding**: vocabulary lookup (`<UNK>` = 1), first 160 ids, right-padded with `<PAD>` = 0.
- **ANN**: Embedding(30000, 128) → masked mean pooling → Linear(128→192) → ReLU → Dropout → Linear(192→128) → ReLU → Dropout → three heads.
- **TextCNN**: Embedding → Conv1d k=3,4,5 (128 channels, padding k//2) → ReLU → global max pool → Linear(384→192) → Linear(192→128) → three heads.
- **Class order**: `low, medium, high` · `minor, major, critical` · `bug, feature, question, documentation, other` (validated against `model_config.json` at startup).
- Loaded once at startup with `torch.load(map_location="cpu", weights_only=True)`, `load_state_dict(strict=True)`, `model.eval()`, inference under `torch.inference_mode()`.

`results/confusion_matrices.json` was transcribed from the notebook's PNG figures and verified programmatically: row sums equal the classification-report supports, and accuracy and macro-F1 recomputed from the matrices equal `experiment_summary.json` exactly.

## Team and Git workflow

| Member | GitHub | Area of responsibility |
|---|---|---|
| **Tahsin** | [tahsin2305341391-jpg](https://github.com/tahsin2305341391-jpg) | Backend, model integration, CI and deployment |
| **Tasmim Jewel Joya** | [joya2305341509-lab](https://github.com/joya2305341509-lab) | Frontend, responsive design, accessibility, UI tests and documentation |

Remaining work, branches and commit plans for each member are in **[docs/CONTRIBUTION_PLAN.md](docs/CONTRIBUTION_PLAN.md)**. Each member commits their own changes from their own account, changes reach `main` only through reviewed pull requests, and history is never rewritten.

## AI assistance and authorship

This project used a generative AI assistant, **Claude (Anthropic)**, and the Git history should be read with that in mind:

- The application code in the root commit of `main` (`ff0c1fe`: backend, frontend, tests, Docker and deployment configuration) was **generated with Claude** from the team's trained models and notebook, and was committed from Tahsin's account. The older `tahsin-development` and `joya-development` branches contain an earlier copy of the same generated code, also committed from Tahsin's account.
- Commits authored as **Claude** (`06e9fd1`, `7a37a71`, `48bf9ef`, `5ae4355`, `06f9d1b`) were written by Claude and merged by Tahsin after review in pull requests #1–#3.
- Claude also helped prepare the deployment on Render and Vercel and the final project report, which contains its own AI Use Disclosure.
- No reported result was produced by AI. Every dataset statistic, metric and confusion matrix comes from the saved outputs of the executed notebook and the files in `results/` and `reports/`.

Contributions made after 12 December 2026 under each member's own account are described in their pull requests, including any AI tools they used.

---

Dataset: [victor-betus/github-issues-dataset](https://huggingface.co/datasets/victor-betus/github-issues-dataset) · Repository: [tahsin2305341391-jpg/BugSense-AI](https://github.com/tahsin2305341391-jpg/BugSense-AI)
