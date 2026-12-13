# Team Git guide (superseded)

> **Superseded on 12 December 2026.** This guide describes how the initial code was meant to be added and is kept only for the record. The current plan, branches and commit workflow are in [CONTRIBUTION_PLAN.md](CONTRIBUTION_PLAN.md). Do not follow the steps below.

How to add this application to `tahsin2305341391-jpg/BugSense-AI` so that **each member commits the work they are responsible for, from their own account, on their own branch**. Nothing here rewrites history or force-pushes.

## Current state of the repository (checked 12 Dec 2026)

| Branch | Contents |
|---|---|
| `main` | `README.md`, `.gitignore`, `notebooks/BugSense_AI_Complete_Colab.ipynb` (1 commit) |
| `tahsin-development` | `main` + `models/model_config.json`, `models/vocabulary.json`, five ANN result files (2 more commits) |
| `joya-development` | same as `main` |

The artifacts already on `tahsin-development` are byte-identical to the ones in this project, so copying them again changes nothing. The repository notebook is **kept as is**; the executed copy with outputs is added as `notebooks/BugSense_AI_Complete_Colab_executed.ipynb`.

## Who commits what

| Path | Owner | Why |
|---|---|---|
| `backend/` (app, tests, requirements, Dockerfile, `.env.example`) | Tahsin | Inference engine, API, database, backend tests |
| `models/best_ann.pt`, `models/best_textcnn.pt`, `models/SHA256SUMS` | Tahsin | Model artifacts for inference |
| `results/`, `reports/`, `notebooks/BugSense_AI_Complete_Colab_executed.ipynb` | Tahsin | Experiment outputs read by the backend |
| `scripts/` | Tahsin | Artifact verification / fetch / smoke test |
| `render.yaml`, `.dockerignore`, `docker-compose.yml`, `.gitignore`, `data/.gitkeep` | Tahsin | Backend deployment |
| `frontend/` (all of it, incl. `vercel.json`, tests) | Joya | Frontend, UI/UX, dashboard, charts, frontend tests, Vercel deployment |
| `README.md`, `docs/` | Joya | Project documentation and presentation (swap if you prefer — just agree first) |

Because the two sets of paths do not overlap, the two pull requests will merge without conflicts.

## Before you start

1. Download and unzip `BugSense-AI-complete.zip` somewhere **outside** your clone, e.g. `~/Downloads/BugSense-AI-complete/`. Below this folder is called `$SRC`.
2. Make sure your Git identity is your own:
   ```bash
   git config user.name    # should print your name
   git config user.email   # should print the email linked to your GitHub account
   ```

---

## Tahsin — on `tahsin-development`

```bash
SRC=~/Downloads/BugSense-AI-complete     # adjust
git clone https://github.com/tahsin2305341391-jpg/BugSense-AI.git
cd BugSense-AI
git checkout tahsin-development
git pull origin tahsin-development

# 1. Ignore rules that allow the two checkpoints (needed before adding .pt files)
cp "$SRC/.gitignore" .gitignore
git add .gitignore
git commit -m "Update .gitignore: keep served checkpoints, ignore local DB and env files"

# 2. Model artifacts and experiment results
mkdir -p models results reports notebooks data
cp "$SRC"/models/best_ann.pt "$SRC"/models/best_textcnn.pt "$SRC"/models/SHA256SUMS models/
cp "$SRC"/results/* results/
cp "$SRC"/reports/experiment_summary.json reports/
cp "$SRC"/notebooks/BugSense_AI_Complete_Colab_executed.ipynb notebooks/
cp "$SRC"/data/.gitkeep data/
git add models results reports notebooks/BugSense_AI_Complete_Colab_executed.ipynb data/.gitkeep
git commit -m "Add trained ANN/TextCNN checkpoints, TextCNN results and experiment summary"

# 3. Inference engine
mkdir -p backend
cp -R "$SRC"/backend/app backend/
cp "$SRC"/backend/requirements.txt "$SRC"/backend/requirements-dev.txt "$SRC"/backend/.env.example backend/
git add backend
git commit -m "Add FastAPI backend with PyTorch inference engine and SQLite history"

# 4. Tests
cp -R "$SRC"/backend/tests backend/
git add backend/tests
git commit -m "Add backend unit and integration tests"

# 5. Scripts and deployment
cp -R "$SRC"/scripts .
cp "$SRC"/backend/Dockerfile backend/
cp "$SRC"/render.yaml "$SRC"/.dockerignore "$SRC"/docker-compose.yml .
git add scripts backend/Dockerfile render.yaml .dockerignore docker-compose.yml
git commit -m "Add artifact scripts, Dockerfile and Render deployment config"

# Check, then push your branch
python3 scripts/verify_artifacts.py
git status            # should be clean
git push origin tahsin-development
```

Then on GitHub: **Pull requests → New → base: `main` ← compare: `tahsin-development`**, ask Joya to review, and merge.

## Joya — on `joya-development`

```bash
SRC=~/Downloads/BugSense-AI-complete     # adjust
git clone https://github.com/tahsin2305341391-jpg/BugSense-AI.git
cd BugSense-AI
git checkout joya-development
git pull origin joya-development

mkdir -p frontend

# 1. Project setup, theme and design system
cp "$SRC"/frontend/{package.json,package-lock.json,vite.config.ts,tsconfig.json,components.json,index.html,vercel.json,.env.example} frontend/
cp -R "$SRC"/frontend/public frontend/
mkdir -p frontend/src/lib frontend/src/hooks frontend/src/components
cp "$SRC"/frontend/src/{main.tsx,App.tsx,index.css,vite-env.d.ts} frontend/src/
cp -R "$SRC"/frontend/src/lib "$SRC"/frontend/src/hooks frontend/src/
cp -R "$SRC"/frontend/src/components frontend/src/
git add frontend
git commit -m "Set up React + Vite frontend with design system, layout and API client"

# 2. Pages
cp -R "$SRC"/frontend/src/pages frontend/src/
git add frontend/src/pages
git commit -m "Add landing, dashboard, prediction studio, model comparison, dataset, history, architecture and about pages"

# 3. Tests
cp -R "$SRC"/frontend/src/test frontend/src/
git add frontend/src/test
git commit -m "Add frontend tests with Vitest and Testing Library"

# 4. Documentation
cp "$SRC"/README.md .
mkdir -p docs && cp -R "$SRC"/docs/* docs/
git add README.md docs
git commit -m "Write project README, setup and deployment guide"

git status            # should be clean
git push origin joya-development
```

Then open a pull request **base: `main` ← compare: `joya-development`**, ask Tahsin to review, and merge after Tahsin's PR.

## Rules we follow

- Each person commits only from their own machine and account. Never commit on the other person's behalf or change author fields.
- No `git push --force`, no `git rebase` of shared branches, no history rewriting.
- Merge to `main` through pull requests so the review is visible.
- Never commit `.env`, `data/*.db`, the raw Parquet dataset, `node_modules/` or virtual environments — `.gitignore` already blocks them.
- If your course requires disclosure of AI-assisted work, add it to the pull request description and the report.
