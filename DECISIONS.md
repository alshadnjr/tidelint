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

## D-006 - Phase 6: Frontend Stack & Offline Assets
- **Date:** 2026-12-22
- **Decision:** Build `web/` with React 18, TypeScript strict, Vite 6, Tailwind CSS v4, TanStack Table v8 + TanStack Virtual v3, Phosphor Icons, and locally bundled `@fontsource/ibm-plex-sans` + `@fontsource/ibm-plex-mono` (zero external font/CDN requests). Parse files in a dedicated Web Worker (`web/src/workers/dataWorker.ts`) for instant previews and smooth 100k-row scrolling.
- **Why:** Verified permissive licenses (MIT, Apache-2.0, OFL-1.1), completely offline bundle, and smooth 100,000-row virtualized grid in browser memory.

## D-007 - Phase 6/9: Demo Scope for `normalize_booleans`
- **Date:** 2026-12-22
- **Decision:** Scoped `normalize_booleans` in the landing-page demo (`web/src/pages/LandingPage.tsx`) to `{ columns: ["active"] }` so numeric `amount_due` values like `0` remain `"0"` instead of becoming `"false"`.
- **Note for v0.2:** `builtin-finance-prep` in `backend/tidelint/samples.py` still calls `normalize_booleans` with empty `params={}`, which should be tightened to auto-skip numeric/currency columns or require column selection.

## D-008 - Phase 6/9: Conservative Masked-Token & Phone Detection
- **Date:** 2026-12-22
- **Decision:** Skip already-masked tokens (`***`, `[REDACTED:`, `hash:`) during `invalid_email` detection in both `web/src/lib/engine.ts` and `backend/tidelint/detector.py`. Keep leading `+` phone strings flagged as spreadsheet formula risks when exporting unneutralized CSVs.

## D-009 - Phase 7: Open-Core & No-License Baseline
- **Date:** 2026-12-22
- **Decision:** Added Docker, Compose, Helm chart, Render/Fly templates, CI workflow, `.env.example`, `FUNDING.yml`, `SECURITY.md`, `CONTRIBUTING.md`, `COMMERCIAL.md`, `PITCH.md`, `ROADMAP.md`, and `docs/good-first-issues.md`. Intentionally kept **no license file** in the repository per Phase 2 instructions.

## D-010 - Phase 9: Playwright Workaround & `react-router-dom` v6 Advisory
- **Date:** 2026-12-22
- **Decision:** Used an isolated Playwright + `axe-playwright-python` environment (`/tmp/tidelint_pw`) with cached Chromium after the IDE browser subagent failed to locate `DevToolsActivePort`. Documented the 2 `npm audit --omit=dev` advisories in `react-router`/`react-router-dom` v6 rather than forcing an unverified major upgrade to v7 during QA freeze.

## D-011 - Phase 9 Follow-up: High-Visibility Sky Blue Band Palette
- **Date:** 2026-12-22
- **Decision:** Updated light and dark theme tokens so solid sky blue (`#38BDF8` / `#7DD3FC`) and white are clearly visible in the first screen (app header bar, landing hero band, left problems pane header, active problem card, active filter/tab states, and primary buttons with `#0B2033` text and `1px solid #0B2033` border, hover `#0EA5E9`). Kept `#0369A1` for links/focus rings on light surfaces (never sky blue text on white), `#0B2033` for focus rings inside sky bands, `#E0F2FE`/`#075985` for chips/selected rows, and zero gradients or shadows.
- **Verification:** `scripts/check_contrast.py` **42/42 PASS** (`#0B2033` on `#38BDF8` = **7.73:1**, on `#7DD3FC` = **9.93:1**, on `#0EA5E9` = **5.97:1**); Playwright + `axe-core` **0 serious/critical** across all 11 views; 14/14 flows passed; 100k browser parse+detect+render **1,294 ms**.

## D-012 - Figma Design System, Single-Source Tokens & Approved Glass Button Exception
- **Date:** 2026-12-22
- **Decision:** Created a fresh `Tidelint UI` Figma file (`https://www.figma.com/design/9Lcla7TWsVRnfmGpUKoSie`) with Light/Dark variables (27 color + 25 scale/motion), 9 IBM Plex text styles, `Glass / Blur 12` effect style, Button sets (`Glass Primary` + `Standard`), 15 core components, a `Motion Specification` frame, and 28 frames (14 Desktop 1440 + 14 Mobile 390, Light & Dark). Consolidated all CSS colors, glass values, and motion timings into `web/src/tokens.css` (mapped via Tailwind v4 `@theme inline`).
- **Approved Exception:** Glass primary button (`rgba(255,255,255,0.55)`, hover `0.75` + `-1px` lift `180ms ease-out`, press `scale(0.98)` `120ms`, `backdrop-filter: blur(12px)`, `1px solid rgba(255,255,255,0.8)`, solid `#FFFFFF` fallback, navy text, no shadow, no gradient) restricted strictly to sky-blue bands (max 2 per screen; never inside data grid or workspace panes).
- **Enforcement:** Added `scripts/check_tokens.py` (wired into `npm test`), dynamic `scripts/check_contrast.py` (62/62 pass), and `scripts/verify_theme.py` (Playwright computed-color audit: 0 off-palette colors across all routes, states, and modals in Light & Dark).
