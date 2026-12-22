# Tidelint v0.1 QA, Figma & Design-System Report (`REPORT.md`)

**Date:** 2026-12-22  
**Repository:** `https://github.com/alshadnjr/tidelint`  
**Branches pushed:** `feat/mvp` (backend MVP), `feat/frontend` (frontend, single-source tokens, glass buttons, Figma alignment, readiness docs, launch drafts, QA, this report). `main` remains untouched with initial `README.md` only and **no license file**.  
**Figma Design System:** [`Tidelint UI`](https://www.figma.com/design/9Lcla7TWsVRnfmGpUKoSie) (file key `9Lcla7TWsVRnfmGpUKoSie`)  
**Go / No-Go Verdict:** **GO** for v0.1 open-source preview release (with the documented caveats and unverified items below).

---

## 1. What Was Built in Figma (`Tidelint UI`)

- **Pages (5):** `01 Foundations & Tokens`, `02 Components`, `03 Motion Spec`, `04 Desktop Screens (1440)`, `05 Mobile Screens (390)`.
- **Variables:**
  - `Tidelint Colors` (`Light` & `Dark` modes): **27** variables with explicit `scopes` and `WEB` `var(--...)` code syntax (`bg/page`..`glass/border`).
  - `Tidelint Scale` (`Value` mode): **25** spacing, radius (`2px`/`4px`), type (`12–44px`, `IBM Plex Sans`/`Mono`), glass blur (`12px`), and motion (`120ms`/`180ms`/`240ms`) variables.
- **Styles:** **9** IBM Plex Sans & Mono text styles + `Glass / Blur 12` effect style (`BACKGROUND_BLUR` radius `12`, zero shadows).
- **Components:**
  - `Button / Glass Primary` (6 states: `Default`, `Hover`, `Pressed`, `Focus`, `Disabled`, `Loading`; translucent white `55%`/`75%`, `blur(12px)`, `1px` white `80%` border, navy text, no shadow/gradient).
  - `Button / Standard` (24 variants: `Solid Primary`, `Secondary`, `Ghost`, `Destructive` × 6 states).
  - **15** core components: `Input`, `Chip`, `Tab / Active`, `Toggle`, `Tooltip`, `Toast / Success`, `DropZone`, `ProblemItem / Selected`, `PaneHeader`, `GridRow / With Problem Cell`, `Modal / Export`, `CommandPalette`, `Sidebar`, `TopBar`, `Footer`.
- **Motion:** Dedicated `Motion Specification` frame (`1:319`) documenting glass hover (`55% -> 75%`, `-1px`, `180ms ease-out`), press (`scale(0.98)`, `120ms`), instant focus ring, quiet progress bar loading, page reveal (`fade` + `8px`, `240ms`), and `prefers-reduced-motion: reduce` instant fallback.
- **Screens:** **14** Desktop `1440px` frames (Light & Dark) + **14** Mobile `390px` frames (Light & Dark) covering Landing, Upload, Three-pane Workspace, Recipes, API Docs, Settings, and Empty/Loading/Error/Offline states.
- **Visual defect fixes applied in Figma:** Shifted non-Landing desktop frames down `360px` to remove slight overlap with the `1406px` Landing frame; wrapped the `High` label inside the dark Workspace selected `ProblemItem` in a `status/error-bg` pill (`2:2`) for contrast.

### Captured Figma Renders (`docs/figma/`)
- `docs/figma/button-glass.png` — `Button / Glass Primary` (6 states)
- `docs/figma/landing-1440-light.png` — `Landing — 1440 (Light)`
- `docs/figma/workspace-1440-dark.png` — `Workspace — 1440 (Dark)`
- `docs/figma/motion-spec.png` — `Motion Specification`

---

## 2. Reference Principles Used

Distilled (principles only, zero copied assets/text/code/logos) from `lapa.ninja/color/blue/page/2`, `saasframe.io` DX landing pages, `dribbble.com/kiranparida` UI elements, and `webflow` glass-style; full 10-line summary is recorded in [`DESIGN.md`](DESIGN.md):
- Solid sky-blue hero/header bands with calm white previews below for immediate hierarchy.
- Dual hero CTAs (open tool vs try sample), interactive real-component demo, and one-click Docker copy block.
- Consistent `1px` borders, tabular monospace counts, and icon + label + outline/pattern on status/problem cells.
- Restrained frosted glass **only** on sky-blue bands (max 2/screen), thin white edge, `blur(12px)`, zero shadows, solid `#FFFFFF` fallback, opacity/lift hover feedback, and reduced-motion compliance.

---

## 3. Code Alignment & Automated Enforcement Results

All colors, glass values, and motion timings live in one file: [`web/src/tokens.css`](web/src/tokens.css) (mapped into Tailwind v4 via `@theme inline` in [`web/src/index.css`](web/src/index.css)).

| Check | Command | Result |
|---|---|---|
| Single-source token scan | `python3 scripts/check_tokens.py` | **PASS** (`21` source files, `favicon.svg`, `1` built CSS file; **0** hardcoded hex/rgb/hsl outside `tokens.css`, **0** default Tailwind color classes, **0** gradients/shadows) |
| WCAG 2.2 AA contrast (dynamic from `tokens.css`) | `python3 scripts/check_contrast.py` | **62 / 62 PASS** (text >= 4.5:1, controls/focus >= 3.0:1, plus all 6 composited glass-over-sky-band checks) |
| Playwright computed-color audit | `scripts/verify_theme.py` | **PASS** (`0` off-palette computed colors across all routes, states & modals in Light & Dark) |
| Backend lint/format/tests | `ruff format --check`, `ruff check`, `pytest` | **PASS** (`11` files formatted, `0` lint issues, **20 passed**, 1 `StarletteDeprecationWarning`) |
| Frontend typecheck | `npm run typecheck` | **PASS** (`0` errors) |
| Frontend unit + token tests | `npm test` (`vitest run && check_tokens.py`) | **PASS** (`4` unit tests passed + token check passed) |
| Frontend production build | `npm run build` | **PASS** (`2.21s`, `index-LFnHOoJ1.js` `438.19 kB` / `123.80 kB` gzip, `index-kVszYl-N.css` `38.09 kB` / `7.13 kB` gzip) |
| Dependency audit | `npm audit --omit=dev` | **2 advisories (1 moderate, 1 high)** in `react-router` / `react-router-dom` v6 (`fix` requires breaking upgrade to `v7.18.8`) |
| Secret scan | `git grep` + `grep -rnE` | **PASS** (`0` hits) |
| Playwright + `axe-core` (11 views) | `/tmp/tidelint_qa.py` | **0 serious / critical** on all 11 views (`2–3` minor/moderate notices per view) |
| Automated UX flows | `/tmp/tidelint_qa.py` | **14 / 14 passed**; `0` console errors; `0` external requests; `390px` overflow `390/390`; `reduced_motion_css: 1e-06s` |

### Key Verified Contrast Ratios (from `scripts/check_contrast.py`)
- Body `#0B2033` on `#F0F9FF` / `#FFFFFF` / `#E0F2FE`: **15.53:1** / **16.55:1** / **14.43:1**
- Muted `#4A6176` on `#F0F9FF` / `#FFFFFF` / `#E0F2FE`: **6.04:1** / **6.44:1** / **5.61:1**
- Links/focus `brand-ink` `#0369A1` on `#F0F9FF` / `#FFFFFF` / `#E0F2FE`: **5.57:1** / **5.93:1** / **5.17:1**
- Navy `#0B2033` on `brand` `#38BDF8` / `brand-strong` `#0EA5E9` / `brand-soft` `#7DD3FC`: **7.73:1** / **5.97:1** / **9.93:1**
- **Navy `#0B2033` on Glass Primary (55% white default / 75% white hover):**
  - Over `brand` (`#38BDF8`): **11.65:1** (`#A5E1FC`) / **13.59:1** (`#CDEEFD`)
  - Over `brand-soft` (`#7DD3FC`): **13.13:1** (`#C4EBFE`) / **14.56:1** (`#DEF4FE`)
  - Over `brand-strong` (`#0EA5E9`): **10.39:1** (`#93D6F5`) / **12.80:1** (`#C3E8FA`)
- Focus ring adjustment: `brand-ink` (`#0369A1`) on `#38BDF8` is `2.77:1` (`< 3:1`), so focus rings inside sky-blue bands use navy (`#0B2033`, **7.73:1**); dark mode primary button border uses `#7DD3FC` (**9.71:1** on `#112231`) instead of `#0B2033` (`1.02:1`).
- Guard check confirming sky blue is never used as text on white: `#38BDF8` = `2.14:1`, `#0EA5E9` = `2.77:1`, `#7DD3FC` = `1.67:1`.

---

## 4. Screenshots & Brand Assets

### All Live Coded Page Screenshots (`docs/screenshots/`, 14 files)
- `docs/screenshots/landing-light.png` & `docs/screenshots/landing-dark.png`
- `docs/screenshots/start-light.png` & `docs/screenshots/start-dark.png`
- `docs/screenshots/workspace-light.png` & `docs/screenshots/workspace-dark.png`
- `docs/screenshots/recipes-light.png` & `docs/screenshots/recipes-dark.png`
- `docs/screenshots/api-docs-light.png` & `docs/screenshots/api-docs-dark.png`
- `docs/screenshots/settings-light.png` & `docs/screenshots/settings-dark.png`
- `docs/screenshots/about-light.png` & `docs/screenshots/about-dark.png`

### Brand & README Assets
- Favicon: `web/public/favicon.svg` (strictly token hexes `#0B2033`, `#FFFFFF`, `#38BDF8`)
- Social preview (`1200×630`): `docs/assets/social-preview.png`
- Demo GIF: `docs/assets/tidelint-demo.gif` (`562.3 KB`)

---

## 5. Measured 100,000-Row Performance

Synthetic 100,000-row CSV (`8.32 MB`, 8 columns):
- Browser Web Worker parse + detect + virtualized render: **`1,297 ms`** (prior runs `1,294–1,301 ms`)
- Backend `POST /api/v1/inspect`: **`6,064.48 ms`**
- Backend `POST /api/v1/transform` (8 steps): **`61,806.06 ms`** (`rows_before=100000`, `rows_after=99000`, `removed=1000`, `cells_changed=443675`; bottleneck: `parse_date_to_iso` across 15 formats when `columns` is unset)

---

## 6. Known Caveats

1. **`builtin-finance-prep` (`backend/tidelint/samples.py:180`):** calls `normalize_booleans` with empty `params={}` (landing demo is scoped to `["active"]`).
2. **Em dash in sample warning (`backend/tidelint/samples.py:122`):** `"Synthetic sample data — no real customer records."`
3. **`react-router` / `react-router-dom` v6 advisories:** 2 `npm audit --omit=dev` notices (breaking upgrade to `v7.18.8` deferred beyond QA freeze).
4. **No license file:** intentionally omitted per Phase 2 instructions.

---

## 7. Unverified

- **Interactive Figma prototype noodles:** documented visually in the `Motion Specification` frame (`1:319`) rather than wired as Figma prototype reactions.
- **Cosmetic line wrap in `Motion Specification` (`1:319`):** `"background-color"` wraps before the final `"r"` in the narrowest column.
- **Docker image build & container run** (`Dockerfile`, `docker-compose.yml`): local Docker daemon was not running.
- **Helm lint / Kubernetes deploy**, **Render / Fly.io deploys**, and **GitHub Actions CI run** on remote runners.
- **100 MB Excel (`.xlsx`) upload stress test** (only 100k-row CSV was benchmarked).
- **Exact minor/moderate `axe-core` rule IDs** (`0` serious/critical confirmed; minor/moderate IDs not printed).
- **Real assistive technologies** (VoiceOver, NVDA, JAWS) and **non-Chromium browsers** (Safari, Firefox, Edge — including visual verification of `backdrop-filter: blur(12px)` fallback behavior in browsers lacking support).
- **Live `react-router-dom` v7 upgrade** and **external launch posts** (`docs/launch/*` drafted only, not posted).
