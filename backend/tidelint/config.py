"""Environment-driven configuration and metadata-only structured logging."""

from __future__ import annotations

import json
import logging
import os
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path


def _split_csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    host: str = field(default_factory=lambda: os.getenv("TIDELINT_HOST", "127.0.0.1"))
    port: int = field(default_factory=lambda: int(os.getenv("TIDELINT_PORT", "8000")))
    max_upload_mb: int = field(default_factory=lambda: int(os.getenv("TIDELINT_MAX_UPLOAD_MB", "100")))
    max_preview_rows: int = field(default_factory=lambda: int(os.getenv("TIDELINT_MAX_PREVIEW_ROWS", "200")))
    max_xlsx_uncompressed_mb: int = field(
        default_factory=lambda: int(os.getenv("TIDELINT_MAX_XLSX_UNCOMPRESSED_MB", "250"))
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _split_csv(
            os.getenv(
                "TIDELINT_CORS_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000"
            )
        )
    )
    recipes_dir: str = field(default_factory=lambda: os.getenv("TIDELINT_RECIPES_DIR", ""))
    static_dir: str = field(default_factory=lambda: os.getenv("TIDELINT_STATIC_DIR", ""))
    log_level: str = field(default_factory=lambda: os.getenv("TIDELINT_LOG_LEVEL", "INFO"))
    demo_mode: bool = field(
        default_factory=lambda: os.getenv("TIDELINT_DEMO_MODE", "true").lower() in {"1", "true", "yes"}
    )

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def max_xlsx_uncompressed_bytes(self) -> int:
        return self.max_xlsx_uncompressed_mb * 1024 * 1024

    @property
    def recipes_path(self) -> Path | None:
        return Path(self.recipes_dir).resolve() if self.recipes_dir else None


class JsonFormatter(logging.Formatter):
    """Structured JSON logs with zero file contents or PII."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(record.created)),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        extra = getattr(record, "meta", None)
        if isinstance(extra, dict):
            payload.update(extra)
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> logging.Logger:
    logger = logging.getLogger("tidelint")
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    logger.propagate = False
    return logger
