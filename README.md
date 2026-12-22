# Tidelint

A self-hosted data toolbox (web app and stateless REST API) that cleans, deduplicates, validates, converts, and masks personal data in CSV, TSV, Excel (`.xlsx`), and JSON/JSONL files for non-technical staff.

> **Work in progress:** v0.1 is built on feature branches (`feat/mvp`, `feat/frontend`). There is intentionally **no license file** in this repository yet.

![Tidelint demo: drop a messy CSV, inspect issues, apply one-click fixes, toggle before/after, and export safely](docs/assets/tidelint-demo.gif)

---

## See the result in 10 seconds

| Before (raw messy upload) | After (one-click fixes + PII masked) |
|---|---|
| ![Tidelint workspace before cleaning](docs/assets/workspace-before.png) | ![Tidelint workspace after cleaning](docs/assets/workspace-after.png) |

| Light landing view | Dark landing view |
|---|---|
| ![Tidelint landing page light mode](docs/assets/landing-light.png) | ![Tidelint landing page dark mode](docs/assets/landing-dark.png) |

- Preview **5 sample cell changes** before applying any fix.
- Undo and redo with a readable step history.
- Save any cleaning flow as a reusable **JSON recipe** with a ready-to-copy `curl` command.
- Keep **personal data masked by default** in previews (explicit reveal toggle).
- Export CSVs with **formula-injection neutralization** so `=CMD|...` payloads do not execute in spreadsheets.

---

## Privacy posture

**Processed on this server, never stored. In-browser previews parse locally in a Web Worker.**

- Uploads are processed in memory during the request and are **not written to disk by default**.
- No analytics, no telemetry pixels, no external CDNs, no Google Fonts requests. IBM Plex Sans and IBM Plex Mono are bundled locally.
- Binds to `127.0.0.1` by default.
- File contents are never placed in URLs, logs, or error stacks.
- Logs record metadata only (request id, method, route, status, row count, duration).

---

## 60-second quickstart

### Option A: Local development (recommended while v0.1 image is not yet published)

```bash
# 1. Backend (Python 3.11+)
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn tidelint.app:app --host 127.0.0.1 --port 8000

# 2. Frontend (in a second terminal)
cd web
npm ci
npm run dev
```

Open `http://127.0.0.1:5173` for the Vite dev server (proxies `/api` and `/health` to port `8000`), or build `web/dist` and serve everything from one FastAPI process:

```bash
cd web && npm run build
cd ../backend && TIDELINT_STATIC_DIR=../web/dist uvicorn tidelint.app:app --host 127.0.0.1 --port 8000
```

Interactive OpenAPI docs are available at `http://127.0.0.1:8000/docs` and the raw spec at `http://127.0.0.1:8000/openapi.json`.

### Option B: Docker

```bash
docker compose up --build
```

Then open `http://127.0.0.1:8000`. *(Note: Docker image build/run was not verified in the initial build environment because the local Docker daemon was stopped. See `REPORT.md`.)*

---

## What Tidelint does today (v0.1)

- **File formats:** CSV, TSV, Excel (`.xlsx`), JSON, JSONL (up to **100 MB** configurable via `TIDELINT_MAX_UPLOAD_BYTES`).
- **Detection:** Extra whitespace and smart quotes, blank rows, duplicate rows, inconsistent null tokens, mixed date formats, currency/number strings, boolean variants, invalid emails, PII (`email`, `phone`, `ssn`, Luhn-validated `credit_card`, `iban`, `ipv4`, `aadhaar_like`), and spreadsheet formula-injection prefixes.
- **Transforms:** `trim_normalize`, `normalize_nulls`, `drop_empty_rows`, `fix_dates`, `fix_numbers`, `normalize_booleans`, `dedupe`, `mask_pii` (`partial`, `redact`, `hash`), `neutralize_formulas`.
- **Three-pane workspace:** Left faceted problem filters with live counts, center virtualized grid (`TanStack Table` + `TanStack Virtual`, smooth at 100,000 rows), right inspector with 5-row before/after preview and one-click Apply.
- **Keyboard-first:** `Cmd/Ctrl+K` command palette, `j` / `k` row cursor, `?` shortcuts dialog, light and dark themes honoring `prefers-reduced-motion`.
- **REST API endpoints:**
  - `GET /health`
  - `GET /api/v1/meta`
  - `GET /api/v1/sample` and `GET /api/v1/sample/download`
  - `POST /api/v1/inspect`
  - `POST /api/v1/transform`
  - `POST /api/v1/convert`
  - `POST /api/v1/validate`
  - `POST /api/v1/mask`
  - `GET /api/v1/recipes`, `POST /api/v1/recipes`, `DELETE /api/v1/recipes/{recipe_id}`

---

## Honest comparison with OpenRefine

| Capability | Tidelint (v0.1) | OpenRefine |
|---|---|---|
| Target user | Non-technical staff and ops teams | Analysts and power users |
| Setup footprint | Python + FastAPI + static SPA (no JVM) | Java / JVM with manual heap tuning |
| Built-in PII detection & masking | Yes (`partial`, `redact`, `hash`, masked previews) | No native PII masking workflow |
| Fuzzy clustering / reconciliation | **Not yet** (planned for v0.2) | **Yes** (best in class) |
| Stateless REST API + OpenAPI spec | Yes (first-class, with `curl` from recipes) | Older command API, stateful projects |
| Formula-injection CSV export guard | Yes, enabled by default | Manual / not primary workflow |
| Multi-step undo/redo & JSON recipes | Yes | Yes (deeper history expression tools) |
| Expression language (GREL) | No (declarative JSON steps instead) | Yes |
| Telemetry | Zero | Local-first |

---

## Architecture & documentation

- **UI Design Reference (Figma):** [Tidelint UI](https://www.figma.com/design/EBC6AniWIqj3Cg5hW6ZbIe) *(code remains the source of truth)*
- **Design System & WCAG 2.2 AA tokens:** [DESIGN.md](DESIGN.md)
- **Market & Competitor Research:** [RESEARCH.md](RESEARCH.md)
- **Decisions Log:** [DECISIONS.md](DECISIONS.md)
- **QA & Verification Report (with Unverified items):** [REPORT.md](REPORT.md)
- **Roadmap:** [ROADMAP.md](ROADMAP.md)
- **Commercial Model & Support:** [COMMERCIAL.md](COMMERCIAL.md)
- **Pitch Notes:** [PITCH.md](PITCH.md)
- **Security Policy:** [SECURITY.md](SECURITY.md)
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Good First Issues:** [docs/good-first-issues.md](docs/good-first-issues.md)
- **Launch Drafts (not posted):** [docs/launch/](docs/launch/)
- **Deployment Templates:** [Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml), [deploy/helm/tidelint/](deploy/helm/tidelint/), [deploy/render.yaml](deploy/render.yaml), [deploy/fly.toml](deploy/fly.toml)

---

## Repository structure

```text
tidelint/
  backend/              FastAPI stateless API, transforms, PII detector, pytest suite
  web/                  React + TypeScript + Vite + TanStack Table/Virtual + Web Worker
  scripts/              WCAG 2.2 AA contrast verification script
  deploy/               Helm chart, Render, and Fly.io templates
  docs/                 Screenshots, demo GIF, good-first-issues, launch drafts
  .agents/skills/       Project design skill (tidelint-design)
```

---

## Sponsorship

If Tidelint is useful to your team, you can sponsor development at [github.com/sponsors/alshadnjr](https://github.com/alshadnjr). See [COMMERCIAL.md](COMMERCIAL.md) for what stays free and what is planned for future enterprise tiers.
