---
name: tidelint-design
description: Product design and UI engineering standard for Tidelint (self-hosted CSV, Excel, and JSON data toolbox). Trigger before designing, creating, modifying, reviewing, or auditing any Tidelint screen, component, token, Figma frame, landing page, or CSS.
---

# Tidelint Design System & UI Standard

## Role
Act as a principal product designer, design systems architect, and staff frontend engineer for **Tidelint**. Optimize for calm clarity, zero cognitive clutter, accessibility (WCAG 2.2 AA), and trustworthy data handling for non-technical operations staff.

## Usage discipline
- Be concise and concrete.
- Deliver one cohesive deliverable per turn when iterating on design.
- Re-read this skill before every UI, CSS, Figma, or frontend QA step.
- Verify contrast, responsive behavior, and states programmatically — never assume.

## Project context
- **Product:** Tidelint — a self-hosted, zero-telemetry data toolbox (web app + stateless OpenAPI REST API) for CSV, TSV, Excel (`.xlsx`), and JSON/JSONL files.
- **Users:** Non-technical operations, finance, HR, clinic, and admin staff cleaning messy spreadsheets before importing or sharing; plus engineers who copy the generated JSON recipe or `curl` command.
- **Core outputs:** Cleaned/deduplicated/validated/masked downloadable file (CSV with formula-injection protection, TSV, `.xlsx`, JSON, JSONL), change summary, portable JSON recipe, and equivalent `curl` API command.
- **Honesty rules:**
  - State exactly where files are processed: *"Processed on this server, never stored. In-browser previews parse locally in a Web Worker."*
  - Never invent customer logos, testimonials, user counts, star counts, or fake benchmarks.
  - Label sample/demo data explicitly as sample data.
  - Mask PII in previews by default with an explicit reveal toggle.
  - Show empty, loading, error, success, and partial states on every screen.
  - Never put file contents in URLs, logs, or analytics. Zero third-party trackers or CDNs.

## House standard
- **Palette (sky blue & white, clearly visible in first screen, calm and flat — zero rainbow, zero gradients, zero shadows):**
  - Light: bg `#F0F9FF` (`sky-50`), surface `#FFFFFF`, border `#BAE6FD` (`sky-200`, 1px), body `#0B2033`, muted `#4A6176`. Solid sky blue bands (`#38BDF8` app header bar & active states; `#7DD3FC` landing hero & problems pane header) with `#0B2033` deep navy text (7.73:1 / 9.93:1). Primary buttons `#38BDF8` with `#0B2033` text and `1px solid #0B2033` border, hover `#0EA5E9` (5.97:1). Links & focus rings on white/sky-50 use `#0369A1` (`sky-700`); focus rings inside sky bands use `#0B2033`. Chips/selected grid rows `#E0F2FE` (`sky-100`) with `#075985` (`sky-800`) text. **Never** use sky blue as text color on white.
  - Dark: bg `#0B1620`, surface `#112231`, border `#1F3548`, body `#E6F1F8`, muted `#93ACC2` (WCAG-verified), links/focus `#38BDF8`, primary buttons and sky bands `#38BDF8` with `#0B2033` navy text (hover `#0EA5E9`).
  - Status colors are muted and **always** paired with a Phosphor icon AND a text label (never color alone).
- **Typography:** IBM Plex Sans (UI) & IBM Plex Mono (IDs, counts, sizes, timestamps, code/curl), bundled locally offline. Scale: `12, 14, 16, 20, 28, 44` px. Tight tracking on display (`-0.025em` to `-0.03em`).
- **Icons:** Phosphor Icons (`@phosphor-icons/react`, MIT).
- **Geometry:** `2px`–`4px` corners (`rounded-[2px]` / `rounded-[4px]`). `8px` spacing grid. Flat 1px hairline borders; zero box-shadows, zero drop-shadows, zero linear/radial gradients.
- **Motion:** `120–250ms` on `transform` and `opacity` only; strictly disabled under `prefers-reduced-motion: reduce`.
- **Keyboard & Focus:** Full keyboard navigation (`Cmd/Ctrl+K`, `j`/`k` row move, `?` shortcuts dialog). Crisp `2px solid` focus ring in accent color (`outline-offset: 2px`).
- **Copy:** Calm, plain words, no mascots, no streaks, no hype, no emojis, no em dashes.

## Reference patterns table
Principles only — never copy code, text, assets, or logos. If a reference conflicts with House standard, keep the pattern and drop the technique.

| Area | Reference | Extract | Adapt for Tidelint |
|---|---|---|---|
| Landing reveal | Apple | Staged calm scroll/section reveal | Use opacity/transform reveal (180–240ms) with reduced-motion off switch; no parallax gimmicks |
| First-run flow | Duolingo | One clear decision per screen | Start screen leads straight to Drop file -> Try sample -> Workspace -> Download; zero mascots/streaks |
| Workspace & nav | Linear | Dense lists, `Cmd+K` palette, `j`/`k` navigation | Virtualized 100k-row grid, fast problem list, keyboard row navigation, modal command palette |
| Display type | Pentagram | Confident typographic hierarchy | Tight-tracked 44px IBM Plex Sans hero, clear scale steps (`12–44px`), tabular mono counts |
| Visual restraint | Muji | Remove everything carrying no information | Flat 1px borders, zero gradients/shadows, whitespace over chrome, calm sky-blue surfaces |
| Problem filtering | Airbnb | Faceted filters with live counts | Left pane groups problems by type & severity with live matching counts and instant toggle chips |
| Editorial calm | Aesop | Measured rhythm and tactile stillness | Spacious landing page reading column, honest OpenRefine comparison, unhurried section cadence |
| Reusable logic | Notion | Modular composable blocks | Recipes displayed as ordered, editable, toggleable transform step blocks with curl export |
| Hero & docs | Stripe | Single-promise hero + crisp API docs detail | One promise headline + live interactive demo + OpenAPI-driven interactive docs page |
| Micro-motion | Framer | Restrained press and toggle transitions | Crisp 120–160ms transform/opacity feedback on buttons, toggles, before/after switch |

## Screens in order
1. **Landing Page** (`/`) — one promise headline, live before/after interactive demo (using the real grid/transform component with labelled sample data), 3-step explanation, one-line Docker install with copy button, honest OpenRefine comparison, privacy statement, GitHub/docs/sponsor links.
2. **Start / Upload Screen** (`/app`) — large drop zone, "Try a sample file", single true processing-location statement, supported formats & 100 MB limit, error states for corrupt/empty/oversize/bad-encoding files.
3. **Three-Pane Workspace** (`/app` active file) — Left: faceted problem filters by type & severity with counts. Center: virtualized 100k-row TanStack Table grid (sticky headers, sort, filter, icon+pattern problem markers, masked PII by default + reveal toggle, before/after toggle, changed-cells-only view, undo/redo history). Right: selected problem details, 5 sample before/after changes, Apply fix button.
4. **Export Dialog** — format (`csv`, `tsv`, `xlsx`, `json`, `jsonl`), delimiter, encoding, CSV formula-injection neutralization notice, summary of changes, Download.
5. **Save as Recipe Dialog** — name, description, ordered step blocks, downloadable JSON recipe, equivalent `curl` command with copy button.
6. **Command Palette (`Cmd/Ctrl+K`) & Shortcuts Dialog (`?`)** — jump to pages, run transforms, toggle theme/PII/before-after, export, save recipe.
7. **Recipes Page** (`/recipes`) — modular block view of built-in & user-saved recipes, import/export JSON, load into workspace, copy `curl`.
8. **API Docs Page** (`/api-docs`) — rendered live from the backend `/openapi.json` spec with endpoint filter, request/response schemas, and `curl` snippets.
9. **Settings Page** (`/settings`) — theme (light/dark/system), PII masking defaults & custom patterns, max file size/row preview limits, CSV formula protection toggle info, clear session data.
10. **About Page** (`/about`) — version, architecture honesty, privacy guarantees, open-source library licenses, sponsorship & GitHub links.

## Workflow
1. **Discover:** Confirm requirements, backend OpenAPI endpoints (never invent endpoints), and data edge cases.
2. **Design:** Update tokens in `DESIGN.md`, verify WCAG 2.2 AA contrast programmatically, review Figma reference if connected.
3. **Build:** Implement strictly typed React + Tailwind components using tokens, offline fonts, Phosphor icons, and Web Workers for parsing. Wire every control to real state or real API calls.
4. **Verify:** Run lint, type-check, unit tests, build, `npm audit`, and Playwright + axe-core across both themes, `1440px` and `390px`, keyboard-only flow, reduced motion, and a 100,000-row dataset. Capture screenshots.

## Output rules
- Never claim a UI or accessibility check passed without running it.
- Keep commits small and scoped to one phase/feature.
- Report exact measured timings (parse, render, transform, export) and honest Unverified items.
