# Roadmap (`ROADMAP.md`)

## v0.1 — Foundation (Current)
- [x] Stateless FastAPI REST API + OpenAPI 3.1 (`inspect`, `transform`, `convert`, `validate`, `mask`, `recipes`, `health`)
- [x] Safe CSV/TSV/Excel `.xlsx`/JSON/JSONL parsing with encoding detection and zip-bomb checks
- [x] Deterministic PII detection & masking (`partial`, `redact`, `hash`)
- [x] CSV formula-injection neutralization on export
- [x] React + TypeScript + TanStack Virtual 3-pane workspace with Web Worker parsing
- [x] Live landing-page before/after demo, Recipes, live OpenAPI docs, Settings, About
- [x] Command palette (`Cmd/Ctrl+K`), shortcuts (`?`), `j`/`k` row cursor, Undo/Redo, light/dark themes
- [x] Dockerfile, `docker-compose.yml`, Helm chart, Render/Fly templates, CI workflow

## v0.2 — Deeper Cleaning & Reliability
- [ ] Fuzzy/key-collision deduplication (similar to OpenRefine clustering) with preview
- [ ] Multi-sheet Excel picker (choose sheet before importing)
- [ ] Column-level split/merge/rename/drop transform blocks
- [ ] Streaming chunked processing for >100 MB CSV exports without peak RAM spike
- [ ] Per-column validation rule builder directly inside the right inspector

## v0.3 — Team & Governance (Enterprise)
- [ ] Optional SSO (SAML 2.0 / OIDC)
- [ ] Immutable metadata-only audit logs
- [ ] Role-based access control & shared organization recipe library
- [ ] Published multi-arch Docker image (`linux/amd64`, `linux/arm64`) on GHCR
