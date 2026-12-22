# Commercial & Sustainability Model (`COMMERCIAL.md`)

Tidelint is built to stay genuinely useful as a self-hosted open-source tool with zero telemetry and zero paywalled cleaning transforms.

## What Stays Free Forever (Self-Hosted Core)
- Full web app and stateless REST API (CSV, TSV, Excel `.xlsx`, JSON, JSONL)
- All cleaning, deduplication, date/type normalization, validation, and formula-injection protection
- All built-in PII masking rules (`email`, `phone`, `ssn`, `credit_card` Luhn, `iban`, `ipv4`, `aadhaar_like`, custom regex) and strategies (`partial`, `redact`, `hash`)
- Reusable JSON recipes and `curl` generation
- Single-container Docker deployment, Helm chart, and offline operation
- Zero telemetry, zero tracking, zero ads

## Planned Paid Enterprise Features (Team / Org Tier)
These features are **planned** (not yet built) for organizations requiring governance and support:
- **Single Sign-On (SSO):** SAML 2.0 / OIDC integration
- **Immutable Audit Logs:** Tamper-evident logs of who ran which recipe and when (without storing file contents)
- **Team Roles & Permissions (RBAC):** Admin, Analyst, Reviewer, Read-Only scopes and shared recipe libraries
- **Dedicated Support & SLAs:** Priority security patches, onboarding, and custom enterprise connectors

## Contact & Waitlist
- **Contact:** `mailto:hello@tidelint.example` *(placeholder — update before public commercial launch)*
- **Waitlist:** Open an issue or watch [alshadnjr/tidelint](https://github.com/alshadnjr/tidelint) until the waitlist form URL is finalized.
- **Sponsorship:** [github.com/sponsors/alshadnjr](https://github.com/sponsors/alshadnjr)
