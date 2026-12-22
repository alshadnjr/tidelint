# Multi-stage production build for Tidelint (zero JVM, single offline container)
FROM node:22-alpine AS web-build
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM python:3.11-slim AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TIDELINT_HOST=0.0.0.0 \
    TIDELINT_PORT=8000 \
    TIDELINT_STATIC_DIR=/app/web/dist

RUN useradd --create-home --shell /usr/sbin/nologin tidelint
COPY backend/ ./backend/
RUN pip install --no-cache-dir ./backend
COPY --from=web-build /app/web/dist ./web/dist
RUN chown -R tidelint:tidelint /app
USER tidelint

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"

CMD ["uvicorn", "tidelint.app:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
