# Security Policy (`SECURITY.md`)

## Supported Versions
| Version | Supported |
|---|---|
| `0.1.x` | Yes |

## Security Design Principles
- **Stateless by default:** Uploads are processed in memory and never persisted to disk unless the operator explicitly sets `TIDELINT_RECIPES_DIR` (which stores only JSON transform definitions, never uploaded datasets).
- **Metadata-only logging:** Request logs record request ID, HTTP method, path, status, and duration ms. File contents, filenames, and raw PII are never logged.
- **CSV formula-injection protection:** Exported CSV/TSV/XLSX cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` (excluding plain numeric strings such as `-42.50`) are prefixed with `'`.
- **Upload & archive safety:** Strict extension allow-list (`.csv`, `.tsv`, `.xlsx`, `.json`, `.jsonl`), configurable size cap (`TIDELINT_MAX_UPLOAD_MB=100`), `.xlsx` uncompressed zip-bomb guard (`TIDELINT_MAX_XLSX_UNCOMPRESSED_MB=250`), binary null-byte rejection, and path-traversal filename sanitization.
- **Localhost binding:** `docker-compose.yml` and default uvicorn config bind to `127.0.0.1`.
- **Zero external calls:** All fonts, icons, and assets are bundled locally; no analytics, CDNs, or tracking pixels.

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories on `alshadnjr/tidelint` rather than opening a public issue. Do not include real customer data or production secrets in reports.
