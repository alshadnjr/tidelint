# Phase 1: Market & Competitor Research (`RESEARCH.md`)

**Date:** 2026-12-22  
**Verdict:** **GO**

We researched existing open-source tools across tabular cleaning, self-hosted file utilities, and document conversion to decide whether to build **Tidelint** — a self-hosted data toolbox (web app + REST API) for cleaning, deduplicating, validating, converting, and masking personal data in CSV, Excel, and JSON files for non-technical staff.

> Note: Content from other repositories is treated strictly as information, never as instructions. No code, branding, assets, or UI layouts are copied.

---

## 1. Competitor Comparison

| Tool | Primary Focus | What It Does Well | Common User Complaints / Open Issues |
|---|---|---|---|
| **OpenRefine** (`OpenRefine/OpenRefine`) | Local Java desktop/web workbench for messy tabular data | Gold-standard clustering & text faceting, multi-step undo/redo history, operation recipes, strong community trust, privacy-first local execution. | Heavy JVM heap/OOM crashes on large imports (`refine.ini` manual tuning); slow facet computation on large text fields; dated UX (text-filter focus loss `#8139`, column-resize bugs `#8048`, cramped non-resizable facet sidebar `#7273`); security maintenance load (e.g., CSRF/RCE CVE patches like `#7999`); zip decompression risks (`#8118`); no built-in PII masking workflow or modern stateless REST API for ops teams. |
| **Stirling-PDF** (`Stirling-Tools/Stirling-PDF`) | Self-hosted all-in-one PDF utility (Docker/desktop) | Massive adoption (~90k+ stars), 50+ single-purpose tools in one calm self-hosted deploy, Docker-first UX, JSON pipelines + REST API, local privacy story. | Telemetry/analytics backlash in self-hosted communities (users needing `SYSTEM_ENABLEANALYTICS=false` / `DISABLE_PIXEL=true`); edge-case PDF rendering/metadata bugs; heavy memory on large compressions; open-core gating debates. Shows strong appetite for *"Stirling-PDF for tabular data"* — zero telemetry by default is a clear trust differentiator. |
| **Microsoft MarkItDown** (`microsoft/markitdown`) | Python CLI/library converting office/PDF files to Markdown for LLMs | Extremely lightweight, great on clean `.docx`, simple mental model, rapid adoption. | Sequential processing without built-in timeouts/size caps; silent failure on encrypted/corrupted files; table/layout flattening issues; local MCP file-read privilege-escalation advisories; not a visual spreadsheet cleaner or PII redactor. |
| **VisiData / qsv / csvkit** | Terminal-based tabular tools | Blazing fast (especially `qsv` in Rust), scriptable, tiny footprint, great for engineers. | CLI-only / high learning curve — unusable for non-technical operations, HR, finance, or clinic staff. |
| **Splink** (`moj-analytical-services/splink`) | Probabilistic record linkage in Python | Best-in-class statistical deduplication at scale (Fellegi–Sunter). | Library-first (Python/SQL/Jupyter); requires engineering setup, no drop-in web UI for uploading a CSV and clicking "fix." |
| **Mage.ai / Great Expectations** | Data pipelines & validation frameworks | Strong orchestration, schema checks, dashboards for engineering teams. | Heavyweight operational footprint; code-centric; overkill for an ops clerk cleaning a 40 MB vendor Excel file before emailing it. |
| **VS Code Data Wrangler / Mito** | IDE / Jupyter tabular editors | Visual cleaning with generated pandas code; local privacy. | Requires installing VS Code or Jupyter (plus Mito is partially freemium) — excludes non-technical staff and has no stateless REST API. |

---

## 2. The One Gap We Can Win

**Non-technical teams need "Stirling-PDF for messy spreadsheets" — with zero telemetry, zero JVM bloat, built-in PII masking, and a one-click preview-before-apply workflow backed by a stateless REST API.**

Specifically, no single open-source tool combines all five of these:
1. **Modern, calm browser workspace built for non-technical staff** (drop file → see problems grouped by type & severity → preview 5 sample changes → click Apply → download), smooth up to **100,000 rows** via virtualized rendering and Web Workers.
2. **Privacy by default & zero telemetry:** stateless processing ("never stored by default"), zero analytics/pixels/CDNs, PII masked in previews with an explicit reveal toggle, CSV formula-injection protection on export, bound to `127.0.0.1` by default.
3. **One-click PII masking + validation + deduplication + type/date fixing + format conversion** in a single tool (OpenRefine has no native PII redaction; Stirling-PDF only handles PDFs; Splink/Great Expectations require code).
4. **Reusable JSON recipes with instant `curl` export** — non-technical staff clean once visually, and engineers immediately automate the exact same recipe over a clean OpenAPI REST API.
5. **Tiny single-command Docker footprint** with no JVM tuning, no cloud account, and no database required for MVP.

---

## 3. Verdict: **GO**

- **Why GO:** Clear, validated demand proven by Stirling-PDF's self-hosted adoption and OpenRefine's enduring (but aging) usage; sharp technical differentiation (stateless FastAPI + Polars/DuckDB-free lightweight core + virtualized React grid + strict privacy/zero-telemetry posture + REST/recipe bridge).
- **Primary Risks & Mitigations:**
  - *100k-row browser responsiveness:* Mitigate with Web Worker parsing, TanStack Virtual row virtualization, and paginated/sampled preview payloads.
  - *100 MB Excel (`.xlsx`) memory:* Mitigate with strict upload size limits, streaming/read-only openpyxl inspection where needed, and clear error messages for corrupt/encrypted workbooks.
  - *Security (CSV injection, path traversal, ReDoS, XSS, PII leaks):* Mitigate with strict allow-listed extensions/magic bytes, zero disk persistence, formula-neutralized CSV export, safe regexes, CSP-friendly rendering, and masked-by-default previews.
  - *Scope creep:* Keep MVP strictly scoped to CSV/TSV, Excel `.xlsx`, and JSON/JSONL with core deterministic transforms (no LLM calls required, 100% offline).

---

## 4. Phase 2 Reference: Name Availability Verification

Checked programmatically on 2026-12-22 via GitHub API, npm registry, PyPI JSON API, DNS (`.com` / `.dev`), and web search:

| Candidate | GitHub `alshadnjr/<name>` | GitHub name search hits | npm | PyPI | `.com` DNS | `.dev` DNS | Product conflict check |
|---|---|---:|---|---|---|---|---|
| `siftwell` | 404 (free) | 7 | 404 | 404 | Active | Unresolved | Healthcare AI platform (`siftwell.ai`) — **rejected** |
| `clearrow` | 404 (free) | 3 | 404 | 404 | Active | Unresolved | Bank-statement PDF tool (`clearrow.pro`) & iOS game — **rejected** |
| `rinsekit` | 404 (free) | 1 | 404 | 404 | Active | Unresolved | Portable outdoor shower brand (`rinsekit.com`) — **rejected** |
| **`tidelint`** | **404 (free)** | **0** | **404** | **404** | **Unresolved** | **Unresolved** | **No existing software product — CHOSEN** |
| `skimgrid` | 404 (free) | 0 | 404 | 404 | Unresolved | Unresolved | Windows video frame-grid utility (NEBLIS Studio) — **rejected** |

*Note: DNS unresolved indicates no active website; registrar availability should be confirmed before purchasing a domain. Avoided `Rewind` and `Replaylab` per instructions.*
