# Draft — Reddit (`r/selfhosted` / `r/dataengineering`) (do NOT auto-post)

**Title:** Built Tidelint: a zero-telemetry, self-hosted "Stirling-PDF style" toolbox for cleaning CSV, Excel, and JSON files

Hey everyone,

If you love self-hosting local utilities so staff stop uploading customer spreadsheets to random online converters, I built **Tidelint** (open source, pre-v1):

- **No telemetry, no external CDNs, no database required** — fonts and icons are bundled offline; server binds to `127.0.0.1` by default.
- **Web UI for non-technical staff:** drop a file -> see problems by type and severity (duplicates, mixed dates, messy currency/booleans, null placeholders, formula risks, PII) -> preview 5 sample diffs -> Apply fix -> Undo/Redo -> Export.
- **PII masking built in** (`partial`, `redact`, `hash`), masked in previews by default.
- **Reusable JSON recipes + OpenAPI 3.1 REST API** with copyable `curl` commands.
- **Runs in one Docker container** (Python 3.11 FastAPI + React/TanStack Virtual Web Worker frontend, no JVM).

Quick honest note: it does NOT replace OpenRefine for fuzzy text clustering or Wikidata reconciliation yet—it targets fast everyday cleaning, masking, and repeatable API conversion.

Repo: https://github.com/alshadnjr/tidelint
Would love feedback on edge-case files or deployment configs (Docker Compose + Helm chart included).
