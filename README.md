# Tidelint

A self-hosted data toolbox (web app and stateless REST API) for cleaning, deduplicating, validating, converting, and masking personal data in CSV, TSV, Excel (`.xlsx`), and JSON/JSONL files.

[![CI](https://github.com/alshadnjr/tidelint/actions/workflows/ci.yml/badge.svg?branch=feat/frontend)](https://github.com/alshadnjr/tidelint/actions/workflows/ci.yml)

## Demo

![Tidelint 9-second demo: messy CSV, one-click fixes, reusable curl recipe](docs/demo.gif)

Watch the full 20-second demo video ([`docs/demo.mp4`](docs/demo.mp4), 1.12 MB, 1280x720, H.264):

<video src="docs/demo.mp4" controls width="100%"></video>

Regenerate both files anytime from a running server with:

```bash
python scripts/record_demo.py
```

---

## The Problem & How Tidelint Solves It

Operations, finance, HR, and admin staff routinely receive messy CSV, Excel, and JSON files containing duplicates, inconsistent dates, currency strings, spreadsheet formula payloads, and exposed personal data.

- **Cloud converters** require uploading sensitive spreadsheets to external servers.
- **Terminal tools** (`qsv`, `visidata`, `csvkit`) exclude non-technical staff.
- **Local JVM workbenches** (OpenRefine) require Java heap tuning and lack built-in PII masking and a stateless REST API.

Tidelint solves this with a calm three-pane browser interface backed by a stateless FastAPI API:

- **CSV, TSV, JSON, and JSONL** preview and transform locally inside the browser via a Web Worker.
- **Excel (`.xlsx`)** and API calls run **statelessly in memory** on the server and are never written to disk by default.
- Every fix shows **up to 5 real before/after cell diffs** before you click **Apply fix**.
- Every cleaning sequence exports as a **reusable JSON recipe** plus an equivalent **`curl`** command.
- **Zero telemetry**, zero tracking pixels, zero external font or CDN requests.

---

## Features

- **Supported formats:** `.csv`, `.tsv`, `.xlsx`, `.json`, `.jsonl` (up to `100 MB` default, configurable via `TIDELINT_MAX_UPLOAD_MB`).
- **Problem detection:** extra whitespace and smart quotes, blank rows, duplicate rows, placeholder nulls, mixed date formats, formatted numbers/currency, inconsistent booleans, invalid email syntax, personal data (`email`, `phone`, `ssn`, Luhn-validated `credit_card`, `iban`, `ipv4`, `aadhaar_like`, custom regex), and spreadsheet formula prefixes (`=`, `+`, `-`, `@`).
- **Transforms (9 ops):** `trim_normalize`, `drop_empty_rows`, `dedupe`, `normalize_nulls`, `fix_dates`, `fix_numbers`, `normalize_booleans`, `mask_pii` (`partial`, `redact`, `hash`), `neutralize_formulas`.
- **Three-pane workspace:** faceted problem rail with live counts, virtualized `TanStack Table` + `TanStack Virtual` grid, and right-hand inspector with 5 sample diffs and one-click Apply fix.
- **Safety defaults:** PII masked by default in previews (with explicit reveal toggle), CSV formula-injection neutralization enabled by default, `127.0.0.1` bind default, metadata-only structured JSON logs, security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).
- **Keyboard & accessibility:** `Cmd/Ctrl+K` command palette, `j`/`k` row cursor, `?` shortcuts dialog, light and dark themes, `prefers-reduced-motion: reduce`, flat sky-blue & white tokens with 62/62 WCAG 2.2 AA contrast checks passing.
- **Additional pages:** Upload/Start (`/app`), Recipes (`/recipes`), live OpenAPI Explorer (`/api-docs`), Settings (`/settings`), About (`/about`).

---

## Tech Stack

Versions below come directly from `backend/pyproject.toml` (installed in `backend/.venv`), `web/package.json` (locked in `web/package-lock.json`), and `.github/workflows/ci.yml`.

### Backend

| Technology | Version (locked / spec) | Used for | Why it fits |
|---|---|---|---|
| Python | `>=3.11` (CI: `3.11`) | Backend runtime | Minimal footprint, no JVM (`DECISIONS.md` D-004) |
| FastAPI | `0.168.4` (`>=0.115.0,<1.0.0`) | REST API & OpenAPI 3.1 generation | Native OpenAPI spec, fast startup (`DECISIONS.md` D-004) |
| Uvicorn | `0.58.0` (`>=0.30.0,<1.0.0`) | ASGI HTTP server | Reason not documented |
| Pydantic | `2.14.4` (`>=2.8.0,<3.0.0`) | Request/response schema validation | Reason not documented |
| openpyxl | `3.1.5` (`>=3.1.5,<4.0.0`) | Excel `.xlsx` read/write | Reason not documented |
| charset-normalizer | `3.5.3` (`>=3.3.0,<4.0.0`) | Text encoding detection | Reason not documented |
| python-multipart | `0.0.37` (`>=0.0.12,<1.0.0`) | Multipart file uploads | Reason not documented |
| pytest | `9.2.0` (`>=8.3.0`) | Backend unit & API security tests | Reason not documented |
| httpx | `0.29.0` (`>=0.27.0`) | FastAPI `TestClient` transport | Reason not documented |
| ruff | `0.17.8` (`>=0.6.0`) | Python linting & formatting | Reason not documented |

### Frontend & Tooling

| Technology | Version (locked / spec) | Used for | Why it fits |
|---|---|---|---|
| Node.js | CI: `22` (`node:22-alpine` in Docker) | Frontend build & dev server | Reason not documented |
| React / React DOM | `18.3.1` (`^18.3.1`) | UI rendering | Reason not documented |
| React Router DOM | `6.30.6` (`^6.28.0`) | Client-side routing | Reason not documented |
| TypeScript | `5.9.3` (`^5.7.2`) | Strict type checking | Reason not documented |
| Vite | `6.4.6` (`^6.0.3`) | Dev server, proxy, production build | Reason not documented |
| Tailwind CSS + `@tailwindcss/vite` | `4.3.5` (`^4.0.0`) | Utility CSS mapped to `tokens.css` | Reason not documented |
| `@tanstack/react-table` | `8.21.3` (`^8.20.5`) | Headless sorting & filtering | Reason not documented |
| `@tanstack/react-virtual` | `3.15.4` (`^3.10.9`) | Virtualized 100k-row grid viewport | Smooth 100,000-row scrolling in browser memory (`DECISIONS.md` D-006) |
| `@phosphor-icons/react` | `2.1.10` (`^2.1.7`) | UI icon system | Reason not documented |
| `@fontsource/ibm-plex-sans` | `5.3.1` (`^5.1.0`) | Self-hosted UI typography | Zero external font/CDN requests (`DECISIONS.md` D-006) |
| `@fontsource/ibm-plex-mono` | `5.3.2` (`^5.1.0`) | Self-hosted monospace typography | Zero external font/CDN requests (`DECISIONS.md` D-006) |
| Vitest | `2.1.9` (`^2.1.8`) | Frontend unit test runner | Reason not documented |

---

## Architecture

```mermaid
flowchart LR
  User["Browser (React + TS)"] -->|CSV / TSV / JSON / JSONL| Worker["Web Worker (dataWorker.ts)"]
  Worker --> Grid["Virtualized Grid (TanStack Table + Virtual)"]
  User -->|Excel .xlsx / REST API / curl| API["FastAPI (backend/tidelint/app.py)"]
  API --> IO["io_utils.py (encoding + zip-bomb checks)"]
  IO --> Engine["detector.py + pii.py + transforms.py"]
  Engine -->|Stateless response / download| User
  API --> OpenAPI["/openapi.json & /docs"]
  API -.->|Optional TIDELINT_RECIPES_DIR| Recipes["Local JSON Recipes"]
```

For tabular text files (`.csv`, `.tsv`, `.json`, `.jsonl`), parsing, problem detection, and transforms execute locally inside a dedicated Web Worker so the main UI thread stays responsive even at 100,000 rows (`1,297 ms` measured). Excel (`.xlsx`) uploads and automated `curl` recipes hit the stateless FastAPI server, which parses, detects, transforms, and streams responses directly from memory without persisting uploads. When `TIDELINT_STATIC_DIR` points to `web/dist`, the same FastAPI process serves both the API and the built SPA.

---

## Folder Structure

```text
tidelint/
  backend/
    pyproject.toml          Python package metadata, dependencies, pytest & ruff config
    tidelint/
      app.py                FastAPI routes, CORS, security headers, metadata logging, SPA fallback
      config.py             Environment-driven Settings & JSON log formatter
      detector.py           Problem detection rules & 5-sample diff builder
      io_utils.py           Safe CSV/TSV/XLSX/JSON/JSONL parsing, encoding detection & export
      models.py             Pydantic v2 request/response schemas
      pii.py                Deterministic PII detection & masking (partial, redact, hash)
      samples.py            Synthetic sample dataset & 3 built-in recipes
      transforms.py         Cleaning, deduplication, normalization & validation logic
    tests/
      test_api_security.py  API upload limits, headers, path traversal & formula guards
      test_transforms.py    Unit tests for transforms, detector & PII masking
  web/
    index.html              HTML entry with favicon & meta tags
    package.json            Frontend scripts & dependencies
    vite.config.ts          Vite dev server proxy (/api, /health, /openapi.json) & build config
    public/favicon.svg      Token-colored SVG favicon
    src/
      tokens.css            Single source of truth for all colors, glass & motion tokens
      index.css             Tailwind v4 @theme mapping & component classes
      App.tsx               Routes, global shortcuts (Cmd+K, ?), theme & recipe state
      components/           BrandMark, CommandPalette, Dialogs, StatusBadge, TopBar, VirtualDataGrid
      lib/                  api.ts, engine.ts, engine.test.ts, types.ts
      pages/                LandingPage, WorkspacePage, RecipesPage, ApiDocsPage, SettingsPage, AboutPage
      workers/dataWorker.ts Off-main-thread parser, detector & transform runner
  scripts/
    check_contrast.py       WCAG 2.2 AA contrast verifier (reads web/src/tokens.css)
    check_tokens.py         Scans source, favicon & built CSS for off-palette colors
    verify_theme.py         Playwright computed-color audit, 14 screenshots & social preview
    record_demo.py          Playwright + ffmpeg recorder for docs/demo.mp4 & docs/demo.gif
  deploy/
    helm/tidelint/          Helm chart (Chart.yaml, values.yaml, deployment template)
    fly.toml                Fly.io template
    render.yaml             Render template
  docs/
    demo.mp4 / demo.gif     Recorded 20s video & 9s GIF demos
    screenshots/            14 live Light & Dark screenshots (all routes)
    figma/                  4 Figma design-system renders
    assets/                 social-preview.png & legacy QA captures
    launch/                 Draft launch posts (not posted)
    good-first-issues.md    Starter task list
  Dockerfile                Multi-stage node:22-alpine + python:3.11-slim build
  docker-compose.yml        Localhost-bound read-only container compose setup
  .github/workflows/ci.yml  GitHub Actions CI (backend + frontend)
  DESIGN.md                 Design tokens, glass button exception, reference principles & motion spec
  RESEARCH.md               Competitor research & name verification
  DECISIONS.md              Architecture & product decision log
  REPORT.md                 QA, Figma, contrast & unverified-items report
```

---

## Requirements, Installation & Quickstart

### Requirements
- **Python 3.11+** (backend)
- **Node.js 22** recommended (matches CI and `Dockerfile`)
- Optional: **Docker** (for containerized run) and **ffmpeg** + **Playwright** + **Pillow** (only to regenerate `docs/demo.mp4` / `docs/demo.gif`)

### Local setup (two terminals)

```bash
# Terminal 1: Backend
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn tidelint.app:app --host 127.0.0.1 --port 8000

# Terminal 2: Frontend
cd web
npm ci
npm run dev
```

Open `http://127.0.0.1:5173` (Vite proxies `/api`, `/health`, and `/openapi.json` to port `8000`).

### Single-server build (one process)

```bash
cd web && npm run build
cd ../backend
TIDELINT_STATIC_DIR=../web/dist .venv/bin/uvicorn tidelint.app:app --host 127.0.0.1 --port 8000
```

### Real verified API output

```bash
$ curl -s http://127.0.0.1:8000/health
{"status":"ok","version":"0.1.0","uptime_seconds":0.28,"storage_mode":"stateless-in-memory"}

$ curl -s http://127.0.0.1:8000/api/v1/meta
{"name":"Tidelint","version":"0.1.0","supported_formats":["csv","tsv","xlsx","json","jsonl"],"max_upload_mb":100,"max_preview_rows":200,"storage_mode":"stateless-in-memory","telemetry":false,"processing_statement":"Processed on this server, never stored. In-browser previews parse locally in a Web Worker.","demo_mode":true}

$ curl -s http://127.0.0.1:8000/api/v1/sample | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps({'filename': d['dataset']['filename'], 'rows': d['dataset']['row_count'], 'cols': d['dataset']['column_count'], 'total_problems': d['total_problems'], 'problem_groups': len(d['problems']), 'duration_ms': d['duration_ms']}, indent=2))"
{
  "filename": "sample_customers_synthetic.csv",
  "rows": 12,
  "cols": 8,
  "total_problems": 71,
  "problem_groups": 10,
  "duration_ms": 10.46
}
```

### Docker

```bash
docker compose up --build
```

*(Note: `Dockerfile`, `docker-compose.yml`, and `deploy/` templates were not run locally because the Docker daemon was stopped; see [REPORT.md](REPORT.md).)*

---

## Commands & Configuration Options

<details>
<summary><strong>REST API Endpoints</strong> (from <code>backend/tidelint/app.py</code>)</summary>

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Health status, version, uptime, `storage_mode` |
| `GET` | `/api/v1/meta` | Supported formats, limits, `telemetry: false`, processing statement |
| `GET` | `/api/v1/sample` | Inspect synthetic sample dataset |
| `GET` | `/api/v1/sample/download` | Download `sample_customers_synthetic.csv` |
| `POST` | `/api/v1/inspect` | Upload file (`file`, optional `delimiter`), return detected problems |
| `POST` | `/api/v1/transform` | Upload file + `steps` JSON (`mode`: `download` or `preview`, `output_format`, `encoding`, `protect_formulas`) |
| `POST` | `/api/v1/convert` | Convert between `csv`, `tsv`, `xlsx`, `json`, `jsonl` |
| `POST` | `/api/v1/validate` | Validate rows against `rules` JSON (`required`, `unique`, `regex`, `range`, `enum`, `email`, `date_iso`) |
| `POST` | `/api/v1/mask` | Mask PII (`options` JSON: `types`, `strategy`, `columns`, `custom_regex`) |
| `GET` | `/api/v1/recipes` | List built-in and saved recipes |
| `POST` | `/api/v1/recipes` | Create recipe (returns `201`) |
| `DELETE` | `/api/v1/recipes/{recipe_id}` | Delete non-built-in recipe |
| `GET` | `/docs` / `/openapi.json` | Interactive Swagger UI and raw OpenAPI 3.1 spec |

</details>

<details>
<summary><strong>Environment Variables</strong> (from <code>.env.example</code> & <code>backend/tidelint/config.py</code>)</summary>

| Variable | Default | Description |
|---|---|---|
| `TIDELINT_HOST` | `127.0.0.1` | Bind address (`0.0.0.0` inside `Dockerfile`) |
| `TIDELINT_PORT` | `8000` | Server port |
| `TIDELINT_MAX_UPLOAD_MB` | `100` | Max upload size in MB (returns HTTP `413` above cap) |
| `TIDELINT_MAX_PREVIEW_ROWS` | `200` | Max preview rows returned by API endpoints |
| `TIDELINT_MAX_XLSX_UNCOMPRESSED_MB` | `250` | Zip-bomb guard for `.xlsx` archives |
| `TIDELINT_CORS_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000` | Comma-separated allowed CORS origins |
| `TIDELINT_RECIPES_DIR` | *(empty)* | Optional directory to persist user recipes as JSON (empty = in-memory only) |
| `TIDELINT_STATIC_DIR` | *(empty)* | Optional built `web/dist` directory for single-server mode |
| `TIDELINT_LOG_LEVEL` | `INFO` | Python logging level (logs metadata only) |
| `TIDELINT_DEMO_MODE` | `true` | Expose synthetic sample dataset notice |

</details>

<details>
<summary><strong>npm & Script Commands</strong></summary>

- `web`: `npm run dev` (port `5173`), `npm run build` (`tsc -b && vite build`), `npm run preview` (port `4173`), `npm run typecheck` (`tsc --noEmit`), `npm test` (`vitest run && python3 ../scripts/check_tokens.py`), `npm run test:tokens` (`python3 ../scripts/check_tokens.py`).
- `web`: `npm run lint` (`eslint src`) — **currently broken** (see Limitations below).
- `scripts`: `python3 scripts/check_contrast.py`, `python3 scripts/check_tokens.py`, `python scripts/verify_theme.py`, `python scripts/record_demo.py`.

</details>

---

## Tests, Development & CI

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes to `feat/mvp`, `feat/frontend`, and `main`, and on pull requests:
- **Backend job (Python `3.11`):** `pip install -e ".[dev]"`, `ruff check tidelint tests`, `ruff format --check tidelint tests`, `pytest`.
- **Frontend job (Node `22`):** `npm ci`, `npm run typecheck`, `npm test` (`vitest` + `scripts/check_tokens.py`), `npm run build`.

Verified local outputs:

```text
# Backend (cd backend)
$ .venv/bin/ruff check tidelint tests && .venv/bin/ruff format --check tidelint tests && .venv/bin/pytest
All checks passed!
11 files already formatted
20 passed, 1 warning in 0.56s
(StarletteDeprecationWarning: Using `httpx` with `starlette.testclient` is deprecated; install `httpx2` instead.)

# Frontend (cd web)
$ npm run typecheck   -> 0 errors
$ npm test            -> Test Files 1 passed (1), Tests 4 passed (4)
$ npm run build       -> dist built in 2.21s

# Design-system checks (repo root)
$ python3 scripts/check_contrast.py -> ALL 62 CONTRAST CHECKS PASSED.
$ python3 scripts/check_tokens.py   -> TOKEN CHECK PASSED: 21 source file(s), favicon.svg, 1 built CSS file(s) clean.
```

UI design reference in Figma: [`Tidelint UI`](https://www.figma.com/design/9Lcla7TWsVRnfmGpUKoSie) (see [`docs/screenshots/`](docs/screenshots/) for all 14 live Light/Dark page captures and [`DESIGN.md`](DESIGN.md) for the single-source token table and glass button rules).

---

## Limitations & Roadmap

### Known issues found during analysis (not yet fixed)
1. **`web/package.json` `npm run lint` fails:** `"lint": "eslint src"` references `eslint`, which is not declared in `devDependencies` or installed (`sh: eslint: command not found`).
2. **`backend/tidelint/app.py` (`POST /api/v1/transform`):** accepts a `delimiter` form field and passes it to `export_table`, but does not forward `delimiter_override` to `parse_upload` on input.
3. **`backend/tidelint/samples.py` (`builtin-finance-prep`, line 180):** invokes `normalize_booleans` with empty `params={}`, so numeric `0` values become `"false"` when applied to numeric columns.
4. **`backend/tidelint/samples.py` (line 122):** sample warning string contains an em dash (`"Synthetic sample data — no real customer records."`).
5. **`npm audit --omit=dev`:** reports 2 advisories (1 moderate, 1 high) in `react-router` / `react-router-dom` `6.30.6`; remediation requires upgrading to `react-router-dom@7.18.8` (breaking change).
6. **100k-row backend transform latency:** `POST /api/v1/transform` (8 steps on 100,000 CSV rows) measured **`61,806.06 ms`** (`parse_date_to_iso` checks 15 `strptime` formats across all columns when `columns` is unset). Browser Web Worker parse + detect + render on the same file measured **`1,297 ms`**.
7. **Unverified deployment configs:** Docker image (`ghcr.io/alshadnjr/tidelint:latest` is not published yet), `docker-compose.yml`, Helm chart, Render, and Fly.io templates have not been run in this environment; `backend/pyproject.toml` uses version ranges without a lockfile.

### Roadmap (from [ROADMAP.md](ROADMAP.md))
- **v0.2:** fuzzy/key-collision deduplication, multi-sheet Excel picker, column split/merge/rename/drop blocks, streaming chunked exports for >100 MB CSVs, per-column validation builder.
- **v0.3:** optional SSO (SAML 2.0 / OIDC), immutable metadata-only audit logs, RBAC & shared recipes, multi-arch GHCR Docker images.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, PR checks, and coding/design guidelines, and [SECURITY.md](SECURITY.md) for security reporting. Starter tasks are listed in [docs/good-first-issues.md](docs/good-first-issues.md).
