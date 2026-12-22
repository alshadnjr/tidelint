# Architecture & Product Decisions (`DECISIONS.md`)

Running log of key decisions for **Tidelint**, newest phase appended below each previous phase.

---

## D-001 — Phase 1: Go / No-Go Verdict (`GO`)
- **Date:** 2026-12-22
- **Decision:** Proceed (**GO**) with building a self-hosted, zero-telemetry data toolbox for CSV, Excel (`.xlsx`), and JSON/JSONL targeting non-technical staff, pairing a visual 3-pane workspace with a stateless OpenAPI REST API.
- **Why:** OpenRefine suffers from aging UX and JVM memory/security friction; Stirling-PDF proves demand for calm self-hosted file utilities (while triggering telemetry backlash); CLI/code tools exclude non-technical staff. See `RESEARCH.md`.

## D-002 — Phase 2: Product Name (`Tidelint`)
- **Date:** 2026-12-22
- **Decision:** Choose **`tidelint`** (display name **Tidelint**).
- **Why:** Zero GitHub repos with the name, free on npm and PyPI, unresolved `.com` and `.dev` DNS, no competing software product, short (8 chars), conveys calm flowing data (`tide`) + checking/cleaning (`lint`). Avoided `Rewind` and `Replaylab`.

## D-003 — Phase 2: Repo Initialization (No License)
- **Date:** 2026-12-22
- **Decision:** Created public repository `https://github.com/alshadnjr/tidelint` with an initial commit on `main` containing `README.md` only and **no license file**, per explicit instruction. All work proceeds on feature branches (`feat/mvp`, `feat/frontend`). Never merge to `main`, never force push.

## D-004 — Phase 5: Backend Stack (`Python 3.11 + FastAPI`)
- **Date:** 2026-12-22
- **Decision:** Build the stateless REST API in Python 3.11 with FastAPI, Pydantic v2, Uvicorn, openpyxl (`.xlsx`), charset-normalizer, and standard-library CSV/JSON/regex engines (all MIT/BSD/Apache-2.0 compatible).
- **Why:** Minimal dependency footprint, fast startup, no JVM, native OpenAPI 3.1 generation, predictable memory behavior, clean streaming/safe parsing for up to 100 MB, 100% offline.

## D-005 — Phase 5: Zero-Storage & Privacy Posture
- **Date:** 2026-12-22
- **Decision:** The backend processes uploads purely in memory / short-lived request scope and never writes uploaded file contents to disk by default (no database required for MVP). Recipes are stored in memory or exported/imported as portable JSON files (optional local JSON dir when explicitly configured via `TIDELINT_RECIPES_DIR`). Logs record only metadata (request id, route, status, row count, duration ms), never file contents or filenames containing user data.
- **UI Honesty Line:** `"Processed on this server, never stored. In-browser previews parse locally in a Web Worker."` (matching actual architecture: local client-side parsing for instant preview/sample demo + stateless backend API for heavy transforms/conversion/recipes/curl).
