# Draft — Short Blog Post: Why I Built Tidelint (do NOT auto-post)

Every operations team has *that* spreadsheet: exported from a legacy vendor portal, riddled with leading spaces, curly quotes, `03/14/2026` next to `14-Mar-2026`, duplicate rows, `N/A` mixed with `-`, a surprise `=SUM(...)` injection waiting for Excel, and customer phone numbers sitting in plain text.

The existing tools are great—just not together:
- **OpenRefine** is legendary for messy text clustering, yet asks non-technical users to maintain a local Java runtime and lacks built-in PII masking or a clean stateless REST API.
- **CLI power tools** like `qsv` and `visidata` are blazing fast, but out of reach for HR, finance, or clinic staff.
- **Stirling-PDF** proved how much teams love one calm self-hosted Docker utility for PDFs—while showing how fiercely self-hosters care about zero telemetry.

So I built **Tidelint** around four simple promises:
1. **Calm, preview-before-apply UI** built on a Web Worker + TanStack Virtual grid so 100,000 rows stay responsive.
2. **Privacy by default:** CSV/TSV/JSON preview in-browser; server transforms run statelessly in memory with metadata-only logging; zero trackers or CDNs.
3. **Safety first:** PII masked in previews by default, formula-injection neutralization on export, strict upload validation and `.xlsx` zip-bomb caps.
4. **One click to automation:** Every cleaning session saves as a portable JSON recipe alongside its exact `curl` command against the OpenAPI 3.1 API.

Try it locally, break it with your messiest synthetic file, and tell me what's missing: https://github.com/alshadnjr/tidelint
