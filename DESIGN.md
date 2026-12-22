# Tidelint Design System (`DESIGN.md`)

**Visual thesis:** Calm, flat, trustworthy sky-blue and white data toolbox built for non-technical staff—no visual noise, no gradients, no shadows, clear preview-before-apply safety.

---

## 1. Color Tokens & Verified WCAG 2.2 AA Contrast

Programmatically verified with [`scripts/check_contrast.py`](scripts/check_contrast.py) (42/42 checks pass).

### Light Theme (default)
| Token | Hex | Role | Verified Ratio |
|---|---|---|---|
| `--tl-bg` | `#F0F9FF` | Page background (`sky-50`) | Body `#0B2033` → **15.53:1** |
| `--tl-surface` | `#FFFFFF` | Raised cards, panes, modals | Body `#0B2033` → **16.55:1** |
| `--tl-border` | `#BAE6FD` | 1px hairline layout borders (`sky-200`) | Decorative divider |
| `--tl-border-input` | `#5E86A3` | Form input/control boundaries (WCAG 1.4.11) | **3.88:1** on `#FFFFFF` |
| `--tl-text` | `#0B2033` | Primary body, display text, text on sky bands | **16.55:1** on `#FFFFFF` |
| `--tl-text-muted` | `#4A6176` | Secondary labels, helper copy | **6.04:1** bg / **6.44:1** surface |
| `--tl-accent` | `#0369A1` | Links and focus rings on white/sky-50 (`sky-700`) | **5.57:1** bg / **5.93:1** surface |
| `--tl-btn-bg` / `-hover` | `#38BDF8` / `#0EA5E9` | Primary buttons w/ `#0B2033` text & 1px `#0B2033` border | **7.73:1** rest / **5.97:1** hover |
| `--tl-band` | `#38BDF8` | Solid sky-blue band (app header bar, active selections) | `#0B2033` text → **7.73:1** |
| `--tl-band-soft` | `#7DD3FC` | Solid sky-300 band (landing hero, problems pane header, active problem card) | `#0B2033` text → **9.93:1**; `#14334C` lead → **7.83:1** |
| `--tl-chip-bg` | `#E0F2FE` | Chips, selected grid rows (`sky-100`) | `#075985` (`sky-800`) text → **6.59:1** |
| `--tl-chip-text` | `#075985` | Text inside sky chips/selected rows | **6.59:1** on `#E0F2FE` |
| `--tl-ok-fg` / `-bg` | `#166534` / `#ECFDF5` | Valid / fixed / success (always w/ icon + label) | **6.77:1** |
| `--tl-warn-fg` / `-bg` | `#92400E` / `#FFFBEB` | Warning / duplicate / normalize | **6.84:1** |
| `--tl-err-fg` / `-bg` | `#991B1B` / `#FEF2F2` | Error / invalid / formula risk / PII | **7.60:1** |
| `--tl-info-fg` / `-bg` | `#075985` / `#E0F2FE` | Informational / sample-data badge | **6.59:1** |

*Rule:* **Never** use sky blue (`#38BDF8`, `#7DD3FC`, `#0EA5E9`) as text color on white (`2.14:1`, `1.67:1`, `2.77:1`). Inside sky bands, `:focus-visible` uses `#0B2033` (**7.73:1** on `#38BDF8`).

### Dark Theme (`[data-theme="dark"]`)
| Token | Hex | Role | Verified Ratio |
|---|---|---|---|
| `--tl-bg` | `#0B1620` | Page background | Body `#E6F1F8` → **15.92:1** |
| `--tl-surface` | `#112231` | Raised cards, panes, modals | Body `#E6F1F8` → **14.11:1** |
| `--tl-border` | `#1F3548` | 1px hairline layout borders | Decorative divider |
| `--tl-border-input` | `#4F6F8A` | Form input/control boundaries | **3.06:1** on `#112231` |
| `--tl-text` | `#E6F1F8` | Primary body & display text | **14.11:1** on `#112231` |
| `--tl-text-muted` | `#93ACC2` | Secondary text (adjusted to exceed 4.5:1) | **7.76:1** bg / **6.88:1** surface |
| `--tl-accent` | `#38BDF8` | Links and focus rings on dark bg | **8.53:1** bg / **7.56:1** surface |
| `--tl-btn-bg` / `-hover` | `#38BDF8` / `#0EA5E9` | Primary buttons w/ `#0B2033` text & 1px `#0B2033` border | **7.73:1** rest / **5.97:1** hover |
| `--tl-band` / `-soft` | `#38BDF8` | App header, hero, problems header & active states | `#0B2033` text → **7.73:1** |
| `--tl-chip-bg` / `-text` | `#12324A` / `#BAE6FD` | Chips, selected grid rows | **10.01:1** |
| `--tl-ok-fg` / `-bg` | `#86EFAC` / `#0E2A1E` | Success | **10.93:1** |
| `--tl-warn-fg` / `-bg` | `#FCD34D` / `#2B210B` | Warning | **10.99:1** |
| `--tl-err-fg` / `-bg` | `#FCA5A5` / `#2F1418` | Error / PII | **8.97:1** |

*Rule:* Zero gradients (`linear-gradient`/`radial-gradient`), zero shadows (`box-shadow`/`drop-shadow`), zero rainbow palettes. Depth comes solely from `--bg-page` vs `--bg-surface` vs solid sky bands and `1px` borders. Focus rings use `outline: 2px solid var(--brand-ink); outline-offset: 2px` on base surfaces and `outline: 2px solid var(--text-on-brand)` inside sky bands. Single source of truth: [`web/src/tokens.css`](web/src/tokens.css), mapped in Tailwind `@theme inline` inside [`web/src/index.css`](web/src/index.css).

### Approved Exception: Glass Primary Button (Sky-Blue Bands Only)
- **Allowed scope:** ONLY on solid sky-blue bands (landing hero, header, CTA strip), **at most 2 per screen**. Never inside the data grid or workspace panes.
- **Tokens:** fill `var(--glass-bg)` (`rgb(255 255 255 / 0.55)`), hover `var(--glass-bg-hover)` (`rgb(255 255 255 / 0.75)`), border `1px solid var(--glass-border)` (`rgb(255 255 255 / 0.8)`), `backdrop-filter: blur(12px)`, navy `#0B2033` text, **no shadow, no gradient**, solid `#FFFFFF` fallback when `backdrop-filter` is unsupported.
- **Contrast (verified in [`scripts/check_contrast.py`](scripts/check_contrast.py), 62/62 pass):** navy on 55% glass over `brand` `#38BDF8` = **11.65:1** (`75%` hover = **13.59:1**); over `brand-soft` `#7DD3FC` = **13.13:1**; over `brand-strong` `#0EA5E9` = **10.39:1**.
- **Motion:** hover `180ms ease-out` (fill 55% -> 75% + `translateY(-1px)`), press `120ms` (`scale(0.98)`), instant focus ring, page reveal `240ms` (`fade` + `8px` slide), quiet horizontal progress bar for loading. `prefers-reduced-motion: reduce` disables movement and snaps state changes (`0.001ms`).

**Figma design system:** [`Tidelint UI`](https://www.figma.com/design/9Lcla7TWsVRnfmGpUKoSie) (Light/Dark variables, `Button / Glass Primary` + `Button / Standard`, 15 core components, Motion Spec, 1440px & 390px screens). Code remains the source of truth.

---

## 2. Typography, Icons, Geometry & Motion

- **Fonts (bundled locally offline via `@fontsource`):** `IBM Plex Sans` (400, 500, 600, 700) and `IBM Plex Mono` (400, 500, 600).
- **Scale:** `12px` (meta, badges, table micro-labels), `14px` (UI body, controls, grid cells), `16px` (lead prose, pane titles), `20px` (section titles), `28px` (page headers, `-0.02em`), `44px` (landing hero, `-0.03em`).
- **Mono usage:** IDs, row/problem counts, file sizes, timestamps, cell line numbers, JSON recipes, and `curl` snippets (`font-variant-numeric: tabular-nums`).
- **Icons:** Phosphor Icons (`@phosphor-icons/react`, MIT). Every status color is paired with an icon **and** a label.
- **Corners:** `2px` (cells, chips, inputs), `4px` (buttons, cards, modals).
- **Spacing:** Strict `8px` grid (`4px` optical micro-gap inside icon+label pairs only).
- **Motion:** `120–250ms` `cubic-bezier(0.2, 0, 0, 1)` on `transform` and `opacity` only. Global `@media (prefers-reduced-motion: reduce)` disables all transitions and reveals immediately.

---

## 3. Information Architecture

```
/            Landing page (one promise, live real-component demo, 3 steps, Docker install, OpenRefine table, privacy)
/app         Start screen (drop zone, Try sample file, honest processing line) -> 3-pane Workspace (when file loaded)
/recipes     Saved & built-in JSON recipes as modular blocks + import/export + curl
/api-docs    Live OpenAPI 3.1 endpoint explorer loaded from /openapi.json
/settings    Theme, PII masking rules & defaults, limits, CSV formula-injection info
/about       Architecture honesty, privacy statement, open-source licenses, GitHub & sponsor links
```

Global shell: sticky top bar (brand mark, nav links, theme toggle, `Cmd/Ctrl+K` trigger, `?` shortcuts button). Zero sidebar chrome on landing page.

---

## 4. Core Components & All 5 Required States

1. **TopBar** — brand mark, 5 nav links, theme toggle, command palette button.
2. **DropZone** — drag/drop + click browse, accepted extensions (`.csv`, `.tsv`, `.xlsx`, `.json`, `.jsonl`), 100 MB cap, inline validation errors (empty, corrupt, bad encoding, oversize).
3. **ProblemFacetRail (Left Pane, 260px)** — severity & problem-type toggle chips with live counts, search filter, Reset button.
4. **VirtualDataGrid (Center Pane, flex-1)** — TanStack Table v8 + TanStack Virtual v3; sticky header, sortable columns, column filter, row keyboard cursor (`j`/`k`), problem cells marked with **striped diagonal/dotted border pattern + Phosphor icon + label** (never color alone), PII masked by default with reveal toggle, before/after switch, changed-cells-only filter.
5. **InspectorPane (Right Pane, 320px)** — selected problem explanation, exact affected count, 5 sample before→after cell diffs, options (e.g., mask strategy), primary **Apply fix** button.
6. **HistoryBar** — Undo / Redo buttons + expandable readable step list + Save as recipe + Export.
7. **CommandPalette (`Cmd/Ctrl+K`) & ShortcutsDialog (`?`)** — keyboard-first action launcher.
8. **ExportDialog & RecipeDialog** — format/delimiter/encoding selector, change summary, formula-injection note, JSON + `curl` copy.

Every screen implements all 5 states explicitly:
- **Empty:** clear next action (e.g., "Drop a CSV, Excel, or JSON file, or try a sample file" / "No problems match these filters").
- **Loading:** calm progress label + indeterminate line bar (no spinning rainbow).
- **Error:** muted red border + `WarningCircle` icon + plain-language reason + recovery action.
- **Success:** muted green border + `CheckCircle` icon + exact count changed + download/undo link.
- **Partial:** muted amber border + `Warning` icon + counts of skipped/unparsed rows with downloadable summary.

---

## 5. UX Laws Applied

| UX Law | Where Applied | How |
|---|---|---|
| **Hick's Law** | Start screen & Right Inspector | One primary decision per step (Drop or Try sample; single "Apply fix" button per selected problem). |
| **Fitts's Law** | Start DropZone & Toolbar | Large full-width drop zone (`min-height: 240px`), generous hit targets (`>= 36px` height, `44px` on mobile). |
| **Jakob's Law** | VirtualDataGrid & TopBar | Familiar spreadsheet grid conventions (sticky headers, click-to-sort, mono row numbers) and standard `Cmd/Ctrl+K` palette. |
| **Miller's Law** | Landing & Problem Rail | 3-step explanation, 5 sample diffs in the Inspector, grouped problem categories instead of raw rule dumps. |
| **Doherty Threshold** | Web Worker & Virtualization | Client-side parsing in a Web Worker + virtualized row rendering keeps 100,000-row scrolling & filtering responsive (<400ms feedback). |
| **Von Restorff Effect** | Primary CTA & Active Problem | Only primary actions (`Apply fix`, `Download`) use solid sky-700 accent fill; everything else stays calm white/sky-50. |
| **Peak-End Rule** | Export Success & Summary | Export dialog finishes with a crisp summary of exact rows cleaned, duplicates removed, and PII masked + ready-to-copy recipe. |

---

## 6. Reference Patterns & 10-Line Principles Summary

**Principles distilled from requested references (principles only — zero copied assets, text, code, or logos):**
1. Blue evokes operational trust and calm reliability when paired with generous white breathing room (`lapa.ninja/color/blue/page/2`).
2. Full-width solid color hero bands clarify hierarchy immediately above the fold without needing decorative gradients (`lapa.ninja`).
3. Developer-facing landing pages put real interactive outputs and copyable CLI commands directly below the promise (`saasframe.io` DX patterns).
4. Dual CTAs serve two evaluator mindsets side by side: open the working tool immediately or test a safe sample (`saasframe.io`).
5. Quiet, single-row copy-to-clipboard blocks show respect for technical staff time (`saasframe.io`).
6. Dense UI elements stay scannable through consistent 1px borders, tabular monospace metrics, and minimal chrome (`dribbble.com` UI elements).
7. Every status indicator combines an icon, explicit label, and muted fill so meaning never depends on color alone (`dribbble.com`).
8. Translucent frosted buttons work cleanly when restrained to a thin 1px white edge, `blur(12px)`, and solid high-contrast text (`webflow` glass-style).
9. Zero-shadow glass avoids muddiness; responsive feedback comes from opacity shift (`55% -> 75%`) and a crisp `1px` lift (`webflow` glass-style).
10. Restrict glass strictly to colored bands (max 2 per screen) with a solid fallback and reduced-motion respect so performance and legibility hold.

| Area | Reference | Pattern Applied |
|---|---|---|
| Landing staged reveal | Apple | Subtle opacity/transform section reveal (disabled under `prefers-reduced-motion`) |
| First-run flow | Duolingo | One decision per screen (sample -> fix -> download), zero mascots or streaks |
| Dense workspace & keys | Linear | High-density list + `Cmd/Ctrl+K` palette + `j`/`k` row cursor |
| Confident typography | Pentagram | Tight-tracked 44px display hero + crisp 12–44px IBM Plex scale |
| Visual restraint | Muji | Flat 1px hairline borders, sky-50/white stillness, zero gradients/shadows |
| Faceted filtering | Airbnb | Problem type & severity chips with live counts |
| Editorial rhythm | Aesop | Generous reading measure, honest OpenRefine comparison |
| Modular workflows | Notion | Recipes as ordered toggleable transform blocks |
| Hero & docs | Stripe | Single-promise hero + live OpenAPI docs page |
| Micro-motion | Framer | Restrained 120–160ms transform/opacity press & toggle feedback |

---

## 7. Responsive Breakpoints
- **Desktop (`1440px` / `>= 1100px`):** Full 3-pane workspace (`260px | 1fr | 320px`).
- **Tablet (`768px–1099px`):** Collapsible left/right drawers; grid stays full width.
- **Mobile (`390px`):** Single-column stack, horizontally scrollable grid inside its own `overflow-x: auto` container (zero page-level overflow), tab bar switching `Problems / Data / Fix`.
