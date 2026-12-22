# Draft — Show HN (do NOT auto-post)

**Title:** Show HN: Tidelint – Self-hosted CSV/Excel/JSON cleaner with PII masking and a REST API

**Body:**
Hi HN,

I built **Tidelint** because non-technical ops and finance staff keep facing the same problem: they get a messy 20 MB CSV or Excel file full of duplicates, mixed dates, smart quotes, `=CMD|...` formula risks, and customer emails/phones—and their only choices are pasting it into a random cloud converter, wrestling with OpenRefine's JVM heap settings, or waiting on an engineer to write a pandas script.

Tidelint is a small, zero-telemetry, self-hosted web app + stateless FastAPI REST API (no JVM, no database required):

- **CSV, TSV, JSON, JSONL** parse locally in the browser via a Web Worker (rendered with TanStack Virtual for 100k-row smoothness). **Excel (.xlsx)** and API recipes run statelessly in memory on the server and are never written to disk by default.
- **Preview before apply:** Left pane groups detected problems by type and severity with live counts. Right pane shows 5 real before/after sample diffs before you click Apply fix.
- **PII masking built in:** Detects emails, phones, SSNs, Luhn-valid cards, IBANs, IPv4, Aadhaar-like numbers, and custom regexes (`partial`, `redact`, or `hash`). Previews mask PII by default with a reveal toggle.
- **Formula-injection safe by default:** Exports prefix `=`, `+`, `-`, `@` cells (preserving plain negative numbers) with `'`.
- **Reusable recipes + `curl`:** Save your undoable step history as a portable JSON recipe and copy the equivalent `curl` command for automation.

Honest limitation: OpenRefine is still far better at deep phonetic/key-collision clustering and Wikidata reconciliation. Tidelint aims to be the calm, fast, repeatable day-to-day cleaner.

Code: https://github.com/alshadnjr/tidelint  
*(Pre-v1, feedback and harsh bug reports very welcome.)*
