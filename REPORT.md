# Tidelint v0.1 QA & Delivery Report (`REPORT.md`)

**Date:** 2026-12-22  
**Repository:** `https://github.com/alshadnjr/tidelint`  
**Branches pushed:** `feat/mvp` (backend MVP), `feat/frontend` (frontend, readiness docs, launch assets, QA, this report). `main` remains untouched with the initial `README.md` only and **no license file**.  
**Go / No-Go Verdict:** **GO** for v0.1 open-source preview release (with the documented caveats and unverified items below).

---

## 1. Summary of What Was Done

- **Phase 1 (`RESEARCH.md`, `DECISIONS.md`):** Researched OpenRefine, Stirling-PDF, Microsoft MarkItDown, VisiData/qsv/csvkit, Splink, Mage.ai/Great Expectations, and VS Code Data Wrangler/Mito. Logged real open issues and confirmed the wedge: *"Stirling-PDF for messy spreadsheets"* with zero telemetry, no JVM, native PII masking, and a stateless REST API. Verdict: **GO**.
- **Phase 2 (Name & Repo):** Verified 5 candidates across GitHub, npm, PyPI, `.com`, and `.dev`. Selected **`tidelint`** (zero GitHub hits, npm 404, PyPI 404, unresolved `.com`/`.dev` DNS, no competing product). Created public repo `alshadnjr/tidelint` with initial commit (`c1d464c`, README only, **no license**).
- **Phase 3 (Design Skill & `DESIGN.md`):** Created `.agents/skills/tidelint-design/SKILL.md`, `DESIGN.md` (sky blue & white flat system, light/dark tokens, IBM Plex Sans & Mono, Phosphor icons, UX laws, reference mapping), and `scripts/check_contrast.py`.
- **Phase 4 (Figma):** Created **`Tidelint UI`** at `https://www.figma.com/design/EBC6AniWIqj3Cg5hW6ZbIe` (`fileKey: EBC6AniWIqj3Cg5hW6ZbIe`) with Light/Dark color variables (`16`), spacing/radii variables (`7`), `9` IBM Plex text styles, `Button` and `StatusBadge` component sets, and `7` desktop (`1440`) and mobile (`390`) frames. Code remains the source of truth.
- **Phase 5 (`backend/` on `feat/mvp`):** Stateless FastAPI REST API (`health`, `meta`, `sample`, `sample/download`, `inspect`, `transform`, `convert`, `validate`, `mask`, `recipes`, OpenAPI `/docs` + `/openapi.json`), safe CSV/TSV/XLSX/JSON/JSONL parsing, encoding detection, zip-bomb checks, PII detection & masking (`partial`, `redact`, `hash`), CSV formula-injection neutralization, 100 MB cap, localhost bind default, zero disk storage by default, and pytest suite.
- **Phase 6 (`web/` on `feat/frontend`):** React 18, TypeScript strict, Vite 6, Tailwind v4, TanStack Table v8 + Virtual v3, Web Worker parsing, Phosphor icons, locally bundled IBM Plex Sans & Mono (`@fontsource/*`). Implemented landing page with live before/after demo, start/upload drop zone, 3-pane workspace, undo/redo history, recipe dialog with `curl`, export dialog, command palette (`Cmd/Ctrl+K`), shortcuts dialog (`?`), `j`/`k` row cursor, Recipes, live OpenAPI API Docs, Settings, and About.
- **Phase 7 (Readiness):** Added `Dockerfile`, `docker-compose.yml`, `.env.example`, `.github/FUNDING.yml`, `.github/workflows/ci.yml`, `deploy/helm/tidelint/`, `deploy/render.yaml`, `deploy/fly.toml`, `COMMERCIAL.md`, `PITCH.md`, `SECURITY.md`, `CONTRIBUTING.md`, `ROADMAP.md`, and `docs/good-first-issues.md`.
- **Phase 8 (Star-Growth Assets):** Replaced placeholder `README.md` with result-first overview, screenshots, demo GIF (`docs/assets/tidelint-demo.gif`), 60-second quickstart, and honest OpenRefine comparison table. Drafted launch posts in `docs/launch/{hacker-news,reddit,blog-post}.md` (not posted externally).
- **Phase 9 (QA):** Fixed CSS layer override on `.tl-input`, ARIA grid roles in `VirtualDataGrid`, `Cmd+K` and `Save as recipe` accessible labels, scrollable-region `tabIndex={0}` on mobile, masked-token re-flagging in both frontend and backend detectors, em dashes in `LandingPage.tsx`, and scoped `normalize_booleans` in the landing demo to `{ columns: ["active"] }`. Verified all checks below.

---

## 2. Verified Command Results

| Check | Command | Result |
|---|---|---|
| WCAG 2.2 AA contrast | `python3 scripts/check_contrast.py` | **42 / 42 PASS** (`#0B2033` on `#38BDF8` = `7.73:1`, on `#7DD3FC` = `9.93:1`, on `#0EA5E9` = `5.97:1`; links/focus `#0369A1` on white = `5.93:1`; zero sky-blue text on white) |
| Backend formatting | `.venv/bin/ruff format --check tidelint tests` | **PASS** (`11 files already formatted`) |
| Backend lint | `.venv/bin/ruff check tidelint tests` | **PASS** (`All checks passed!`) |
| Backend tests | `.venv/bin/pytest -v` | **PASS** (`20 passed, 1 warning in 0.60s`; `StarletteDeprecationWarning` on `httpx`/`TestClient`) |
| Frontend typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| Frontend unit tests | `npm test` (`vitest run`) | **PASS** (`1 passed`, `4 tests passed` in `376ms`) |
| Frontend build | `npm run build` (`tsc -b && vite build`) | **PASS** in `2.19s` (`index-_ddC_t0a.js` `433.40 kB` / `123.08 kB` gzip; `dataWorker-A457LXvY.js` `16.07 kB`; `index-ChsN0qew.css` `35.61 kB` / `6.75 kB` gzip) |
| Dependency audit | `npm audit --omit=dev` | **2 advisories (1 moderate, 1 high)** in `react-router` / `react-router-dom` v6 (`fix` requires breaking upgrade to `react-router-dom@7.18.8`) |
| Secret scan | `git grep` + `grep -rnE` over tracked & working tree | **PASS** (`0` hits) |
| Browser console errors | Playwright headless Chromium | **PASS** (`[]`) |
| External requests (offline check) | Playwright request capture | **PASS** (`[]`, zero external CDN/font/tracker requests) |
| Mobile horizontal overflow (`390px`) | Landing & Workspace | **PASS** (`inner=390, scroll=390` on both) |
| Reduced motion | `prefers-reduced-motion: reduce` | **PASS** (`1e-06s` computed transition duration) |

### Frontend Dependency Licenses
All top-level frontend dependencies are permissive: `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` (OFL-1.1), React/Router/Tailwind/TanStack/Phosphor/Vite/Vitest (MIT), TypeScript (Apache-2.0).

---

## 3. Playwright & `axe-core` Results

Executed via an isolated Python Playwright venv (`/tmp/tidelint_pw`, `playwright==1.66.1`, `axe-playwright-python==0.1.10`) using cached Chromium (`chromium-1260`) because the IDE `chrome_devtools` subagent could not locate `DevToolsActivePort`.

**All 11 views passed with `0` serious or critical violations:**

| View | Total Violations | Serious / Critical |
|---|---:|---:|
| `landing_light_1440` | 3 | 0 |
| `landing_dark_1440` | 3 | 0 |
| `start_light_1440` | 2 | 0 |
| `workspace_light_1440` | 3 | 0 |
| `workspace_dark_1440` | 3 | 0 |
| `recipes_light_1440` | 2 | 0 |
| `api_docs_light_1440` | 2 | 0 |
| `settings_light_1440` | 2 | 0 |
| `about_light_1440` | 2 | 0 |
| `landing_390` | 3 | 0 |
| `workspace_390` | 3 | 0 |

*(Minor/moderate violation rule IDs were counted by the script but not serialized into `/tmp/tidelint_qa_results.json`; inspect in a follow-up pass if aiming for zero total notices.)*

**Automated flow checks (14 / 14 passed):** `landing_demo_after`, `before_after_toggle`, `undo`, `redo`, `keyboard_jk`, `recipe_curl`, `export_dialog`, `command_palette`, `api_docs_loaded`, `error_empty_file`, `error_corrupt_json`, `error_binary_file`, `browser_100k_loaded`, `reduced_motion_css`.

**Visual spot-checks completed:**
- `docs/assets/landing-after.png`: `amount_due` row 4 remains `0` (not `"false"`), `active` normalized to `true`/`false`, dates ISO-8601, emails and phones masked.
- `docs/assets/workspace-before.png`: search icon cleanly spaced inside `Search rows...`, 3-pane layout aligned, PII & formula badges show both icon and label.
- `docs/assets/workspace-mobile.png`: clean `390px` `Problems (10) / Data / Fix` switcher with zero horizontal clipping.

---

## 4. Measured 100,000-Row Performance

Synthetic 100,000-row CSV (`8.32 MB`, 8 columns):

| Operation | Measured Time | Notes |
|---|---:|---|
| Browser Web Worker parse + detect + virtualized render | **1,294 ms** | Latest run (`task-572`); prior runs `1,294-1,301 ms` |
| Backend `POST /api/v1/inspect` | **6,064.48 ms** | After `pii.py` fast-path guards (prior run: `6,450.75 ms`) |
| Backend `POST /api/v1/transform` (8 steps) | **61,806.06 ms** | Prior run: `62,225.59 ms`; `rows_before=100000`, `rows_after=99000`, `removed=1000`, `cells_changed=443675` |

**Known bottleneck:** `parse_date_to_iso` attempts `datetime.strptime` across 15 formats on every column when `columns` is unset. Restricting date parsing to date-candidate columns or using fast regex pre-filters is the top backend optimization target for v0.2.

---

## 5. Known Caveats & Minor Issues

1. **`builtin-finance-prep` recipe (`backend/tidelint/samples.py` line 180):** Still runs `normalize_booleans` with empty `params={}`, so applying that built-in recipe to a file with numeric `0`/`1` columns converts `0` to `false`. The landing-page demo is already fixed (`{ columns: ["active"] }`).
2. **Em dash in synthetic sample warning (`backend/tidelint/samples.py` line 122):** `"Synthetic sample data — no real customer records."` displays an em dash in the yellow workspace banner (minor style inconsistency).
3. **`react-router` / `react-router-dom` v6 advisories:** 2 `npm audit --omit=dev` warnings (1 moderate, 1 high); fixing requires a breaking major upgrade to `react-router-dom@7.18.8`. Tidelint uses client-side SPA routing without SSR hydration (`deserializeErrors`), which reduces exposure, but upgrading should be scheduled in v0.2.
4. **Phone column `+91 98765 43210`:** Intentionally flagged with both `formula_injection` (leading `+`) and `pii` lock icon for conservative spreadsheet safety.
5. **No license file:** Intentionally omitted per Phase 2 instructions; confirm licensing before accepting external contributions.

---

## 6. Figma Status

- **Status:** Created and verified.
- **URL:** `https://www.figma.com/design/EBC6AniWIqj3Cg5hW6ZbIe` (`Tidelint UI`, file key `EBC6AniWIqj3Cg5hW6ZbIe`)
- **Account:** `juug25btech28655@jainuniversity.ac.in`
- **Role:** Visual design reference; repository code remains the source of truth.

---

## 7. Unverified

The following items were **not** executed or verified in this environment:

- **Docker image build & container run** (`Dockerfile`, `docker-compose.yml`): Docker daemon was not running on this machine.
- **Helm chart lint / Kubernetes deploy** (`deploy/helm/tidelint/`): not executed.
- **Render and Fly.io one-click deploy templates** (`deploy/render.yaml`, `deploy/fly.toml`): not deployed or validated against live providers.
- **GitHub Actions CI workflow** (`.github/workflows/ci.yml`): not yet observed passing on GitHub remote runners.
- **100 MB Excel (`.xlsx`) upload stress test**: backend 100k-row CSV benchmark was measured, but a 100 MB `.xlsx` stress test was not run.
- **Minor/moderate `axe-core` rule IDs**: script recorded counts (`2-3` per view, `0` serious/critical) without printing the exact minor/moderate rule IDs.
- **Real assistive technologies** (VoiceOver, NVDA, JAWS) and manual screen-reader navigation.
- **Cross-browser testing** in Safari, Firefox, and Edge (only headless Chromium was tested).
- **Live `react-router-dom` v7 upgrade & regression suite**: deferred beyond QA freeze.
- **External launch posts** (`docs/launch/*`): drafted only, intentionally not posted.
