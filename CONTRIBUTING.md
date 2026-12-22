# Contributing to Tidelint

Thank you for helping make messy-file cleaning calmer and safer for everyone.

## Local Setup

### Backend (`backend/`)
```bash
cd backend
python3.11 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn tidelint.app:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend (`web/`)
```bash
cd web
npm ci
npm run dev
```
Open `http://127.0.0.1:5173`. API calls proxy to `http://127.0.0.1:8000`.

## Checks Before Opening a PR
```bash
# Backend
cd backend && .venv/bin/ruff check tidelint tests && .venv/bin/ruff format --check tidelint tests && .venv/bin/pytest

# Frontend
cd web && npm run typecheck && npm test && npm run build

# Contrast tokens
python3 scripts/check_contrast.py
```

## Guidelines
- Read `.agents/skills/tidelint-design/SKILL.md` and `DESIGN.md` before changing UI or CSS.
- Keep everything flat (no gradients, no shadows), accessible (WCAG 2.2 AA, icon + label for status), and 100% offline.
- Never add third-party trackers, external font CDNs, or silent upload persistence.
- Add unit tests for every new transform, detector rule, or API parameter.
- Avoid introducing GPL/AGPL dependencies; stick to MIT, BSD, ISC, Apache-2.0, or OFL-1.1.
