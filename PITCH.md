# Tidelint — Product Pitch (`PITCH.md`)

> Strictly honest numbers only. This project is at **v0.1.0 (pre-launch)**: 0 external users, 0 production customers, 0 revenue, and no claimed star traction.

## Problem
Operations, finance, HR, and clinic staff routinely clean messy vendor CSVs, Excel exports, and JSON dumps by hand before importing or emailing them. Existing tools force an uncomfortable trade-off:
- **Cloud converters** risk leaking customer emails, phones, SSNs, or payroll data to third parties.
- **OpenRefine** is powerful locally but carries JVM memory friction, dated UX, and no built-in PII masking or stateless REST API.
- **CLI / Python tools** (`qsv`, `visidata`, `pandas`, `Splink`) exclude non-technical staff.

## Buyer & User
- **End user:** Non-technical ops, finance, HR, and admin staff handling daily spreadsheets (up to 100 MB).
- **Economic buyer:** IT / Security / Data Engineering leads who want one calm Docker container their staff can safely use—plus a clean OpenAPI REST API for automation—with zero telemetry.

## Why It Saves Time & Risk
- Replaces manual Excel find-and-replace, ad-hoc regex scripts, and risky SaaS uploads with a single preview-before-apply workflow.
- Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`) by default before files reach Excel/Sheets.
- Masks PII (`email`, `phone`, `ssn`, `credit_card` Luhn, `iban`, `ipv4`, `aadhaar_like`) in previews by default and on export.
- Lets non-technical staff save their cleaning sequence as a portable JSON recipe + `curl` command for engineering reuse.

## Verified Measurements (v0.1.0)
Measured locally during QA (see `REPORT.md` for full environment details and test outputs):
- Backend unit + API security tests: **20 passed** (`pytest`, `0.53s`)
- Frontend unit tests: **4 passed** (`vitest`)
- Production web build: **`index.js` 433.22 kB (123.04 kB gzip)**, **`dataWorker.js` 16.00 kB**, built in **2.29s**
- WCAG 2.2 AA token contrast: **30 / 30** text and focus/input boundary checks pass programmatically (`scripts/check_contrast.py`)
- 100,000-row benchmark timings: recorded in `REPORT.md` after Phase 9 QA.
