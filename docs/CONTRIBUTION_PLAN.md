# Team contribution plan

This plan lists the remaining improvements to BugSense AI and who owns each one. Each member **writes, tests and commits their own changes from their own GitHub account**, on their own branch, and the other member reviews the pull request before it is merged. Nothing here rewrites history, force-pushes or changes the trained models, the experiment results or the live URLs.

| Member | GitHub | Branch | Area |
|---|---|---|---|
| Tahsin | `tahsin2305341391-jpg` | `tahsin/backend-hardening` | Backend, model integration, CI and deployment |
| Tasmim Jewel Joya | `joya2305341509-lab` | `joya/frontend-accessibility` | Frontend, responsive design, accessibility, UI tests, documentation |

## Commit history audit (12 Dec 2026)

| Commit(s) | Author shown on GitHub | What it contains |
|---|---|---|
| `ff0c1fe` (root of `main`) | Tahsin | The full application (backend, frontend, tests, deployment files) plus the team's notebook. The application code in this commit was **generated with Claude (Anthropic)**; see *AI assistance and authorship* in the README. |
| `06e9fd1`, `7a37a71`, `48bf9ef`, `5ae4355`, `06f9d1b` | Claude | Deployment fixes, per-browser privacy, rate limiting, README update (PRs #1–#3) |
| `b344cf3`, `97a1ce4`, `6bd80ee` | Taskin Tanisha Tahsin (merge commits made on GitHub) | Merges of PRs #1–#3, reviewed and approved by Tahsin |
| `tahsin-development` (11 commits), `joya-development` (12 commits) | Tahsin (all of them) | An earlier, unrelated history of the same files. These branches share no commit with `main`, are older than `main`, and **must not be merged**; they are kept unchanged for the record. |

**Result:** Joya has no commits yet, and none of the existing commits should be re-attributed. The tasks below give each member real, reviewable work of their own.

## Rules for both members

1. Check your identity before your first commit. Both values must belong to **your** GitHub account:
   ```bash
   git config user.name
   git config user.email    # must be an email verified on your GitHub account
   ```
2. Write the code yourself. You may use AI tools, but say so in the pull request description (the report's AI Use Disclosure must stay accurate), and make sure you can explain every line.
3. Commit small, working steps with messages that say what changed and why. Don't make empty, cosmetic or split-for-count commits.
4. Before pushing, run the checks for your area (below). Never commit `.env` files, `node_modules/`, virtual environments, the raw dataset or `*.db` files.
5. Open a pull request into `main`; the other member reviews it on GitHub (**Review changes → Approve** or request changes). Merge only after approval and green checks.
6. Don't change `models/`, `results/`, `reports/`, the notebooks or the Release v1.0.0 assets.

### Getting started

```bash
git clone https://github.com/tahsin2305341391-jpg/BugSense-AI.git
cd BugSense-AI
git fetch origin
git checkout tahsin/backend-hardening        # Joya: git checkout joya/frontend-accessibility
git merge origin/main                        # pick up anything merged since the branch was made
```

---

## Tahsin: backend, model integration and deployment

Checks before every push:
```bash
cd backend
pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.4,<3"
pip install -r requirements-dev.txt
python ../scripts/fetch_artifacts.py https://github.com/tahsin2305341391-jpg/BugSense-AI/releases/download/v1.0.0/BugSense_AI_Model_Artifacts.zip
pytest -q          # 45 tests today; none may be skipped once the checkpoints are present
```

### T1. Continuous integration (GitHub Actions)
*Why:* nothing runs the 61 tests automatically, so a pull request can break the build unnoticed. Without the checkpoints, the backend's golden-output tests are silently **skipped**, so CI must download them.
- Add `.github/workflows/ci.yml` that runs on pull requests and pushes to `main`:
  - **backend** job: Python 3.12, CPU-only torch, `requirements-dev.txt`, fetch and verify the Release v1.0.0 artifacts, `pytest -q`. Fail if any test is skipped (for example, `pytest -q -rs` and check the summary, or a `conftest` option).
  - **frontend** job: Node 20, `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
  - Cache pip and npm downloads.
- Done when both jobs pass on your pull request and the README shows a CI status badge.

Suggested commits: `Add CI workflow for backend tests with model artifacts` · `Add frontend typecheck, test and build job to CI` · `Add CI status badge to README`.

### T2. Rate limiter memory bound
*Why:* `RateLimiter.check` in `backend/app/core/security.py` only empties a client's timestamp queue when that same client makes another request. Its cleanup step deletes only *empty* queues, so the queues of clients who never return keep their old timestamps, are never deleted, and the dictionary can grow without limit.
- Prune entries whose newest timestamp is older than the window, not only empty ones (or sweep periodically).
- Add tests: many one-off client keys followed by time passing (monkeypatch `time.monotonic`) leave the dictionary bounded, and limits for active clients are unaffected.

Suggested commits: `Fix rate limiter cleanup so idle clients are evicted` · `Test rate limiter eviction and window behaviour`.

### T3. Request tracing and timing headers
*Why:* when the live site is slow it is impossible to tell a cold start from slow inference.
- Middleware that adds an `X-Request-ID` (accept a valid incoming one, otherwise generate a UUID) and a `Server-Timing` header with total handler time; for `/api/predict`, include the existing `inference_ms`.
- Log one structured line per request (method, path, status, duration, request id), **without** the issue text, the client id or the IP address.
- Expose the headers to the browser via CORS `expose_headers`, so the frontend can show them.
- Tests for the headers and for the log line containing no issue text.

Suggested commits: `Add request ID and Server-Timing middleware` · `Log one privacy-safe line per request` · `Expose timing headers via CORS and test them`.

### T4. Batch prediction endpoint (model integration)
*Why:* maintainers triage many issues at once; one request per issue is slow on the free tier.
- `POST /api/predict/batch` accepting 1–20 issues and a model name, reusing the same preprocessing and engine (one batched forward pass), storing each result for the caller's client id exactly as `/api/predict` does.
- Each issue counts toward the rate limit (a batch of 20 uses 20 of the 30 per minute).
- Tests: results identical to single predictions for the same inputs (the golden example must still match the notebook), limits on batch size and title length, ownership scoping, rate-limit accounting.

Suggested commits: `Add batched inference to the engine` · `Add POST /api/predict/batch with validation and rate accounting` · `Test batch predictions against single predictions`.

### T5. Deploy and verify (after merge)
Render was connected as a *public Git repository*, so it **does not deploy automatically**. After your pull request is merged:
1. Render dashboard → `bugsense-ai-api` → **Manual Deploy → Deploy latest commit**.
2. When it is live, check `https://bugsense-ai-api-48e6.onrender.com/api/health` (both models loaded) and run `python scripts/smoke_test.py https://bugsense-ai-api-48e6.onrender.com`.
3. Note the result in the pull request.

---

## Joya: frontend, responsive design, accessibility, UI tests and documentation

Checks before every push:
```bash
cd frontend
npm ci
npm run typecheck && npm test && npm run build      # 16 tests today
```
Vercel builds a **preview deployment** for every pull request. Open its link from the pull request page and test your change there before asking for review.

### J1. Cold-start ("waking up") experience
*Why:* the free Render backend sleeps when idle, and the first request takes about a minute. Right now the user only sees a long spinner, or an error if the browser gives up.
- In `frontend/src/lib/api.ts`, add a request timeout with `AbortController` and one automatic retry for health and read requests (never retry `POST /predict` automatically).
- Show a clear, polite notice when a request is slow (for example, after 5 s): *"The server is starting up after being idle. This can take up to a minute."*, with a **Try again** button after a timeout.
- The notice must be announced to screen readers (`role="status"` / `aria-live="polite"`).
- Tests with fake timers for: slow response → notice shown; timeout → error with retry; success → notice gone.

Suggested commits: `Add request timeout and safe retry to API client` · `Show a server wake-up notice for slow requests` · `Test cold-start notice and retry behaviour`.

### J2. Automated accessibility tests
*Why:* the app has a skip link, labelled charts and dialogs, but nothing checks accessibility automatically.
- Add `vitest-axe` (or `jest-axe`) and a test that renders each page (Landing, Dashboard, Studio, Models, Dataset, History, Architecture, About) with the existing fixtures and asserts no axe violations.
- Fix every violation it finds, in light and dark theme (for example, contrast, missing labels, heading order).
- Manually do a keyboard-only pass (Tab, Shift+Tab, Enter, Escape) on the live preview, and record the results in `docs/ACCESSIBILITY.md`.

Suggested commits: `Add axe accessibility tests for all pages` · one commit per real fix (for example, `Fix heading order on Dataset page`) · `Document accessibility checks and keyboard support`.

### J3. Responsive layout at phone and tablet widths
*Why:* the 390 px layout was only checked in a headless browser, never on the live site.
- Use Chrome DevTools device mode on the live site (or the preview) at 360, 390, 768 and 1024 px, in both themes.
- Fix any horizontal scrolling, clipped text or overlapping controls (pay attention to the History table, the confusion matrices, the Studio form and the navigation).
- Add mobile screenshots to `docs/screenshots/mobile/`.

Suggested commits: one commit per real layout fix · `Add mobile screenshots`.

### J4. UI tests for History and Dashboard
*Why:* the existing 16 tests cover the API client, components and the Studio, but not History or the Dashboard.
- History: filtering and search update the request, delete asks for confirmation and removes the row, CSV export calls the export endpoint.
- Dashboard: loading, empty ("no predictions in this browser yet") and error states, and that training statistics are shown separately from live statistics.

Suggested commits: `Test History filtering, deletion and export` · `Test Dashboard loading, empty and error states`.

### J5. Documentation
- `docs/USER_GUIDE.md`: how to make a prediction, read the confidence bars, compare the models, use History and export, plus the cold-start note and the privacy note (history is per browser and resets when the server restarts).
- README: link the user guide and accessibility notes, refresh the screenshots if J3 changed the layout, and add a short *How we worked* section that points to this plan and to *AI assistance and authorship*.
- Keep the README's live URLs, verified results and AI section intact.

Suggested commits: `Add user guide` · `Link user guide and accessibility notes from README`.

### Deploy and verify (after merge)
Vercel deploys `main` automatically. After merging, open https://bugsense-ai-swart.vercel.app, make one prediction with each model, open History, and confirm there are no console errors.

---

## Merge order and deployment safety

1. Merge Tahsin's T1 (CI) first, so every later pull request is checked automatically.
2. Merge further pull requests one at a time. The two areas touch different folders. The likely overlaps are `README.md` and the CORS headers (T3 adds them; J1 may read them): resolve them by merging `origin/main` into your branch, never with a force-push.
3. After each backend merge: Render **Manual Deploy**, then the T5 checks. After each frontend merge: the Vercel check above.
4. If a deployment breaks: on Render, use **Rollback** to the previous deploy; on Vercel, **Promote** the previous production deployment. Then fix forward with a new pull request (use **Revert** on GitHub if needed). Don't force-push `main`.
5. Leave these unchanged: the service names, the URLs `https://bugsense-ai-swart.vercel.app` and `https://bugsense-ai-api-48e6.onrender.com`, the Release v1.0.0 assets, and the environment variables `BUGSENSE_CLIENT_IP_HEADER`, `BUGSENSE_TRUSTED_PROXY_HOPS` and `BUGSENSE_CORS_ORIGINS`.
