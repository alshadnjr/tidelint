"""FastAPI REST API for Tidelint — stateless, offline-ready, OpenAPI 3.1."""

from __future__ import annotations

import json
import time
import uuid
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from . import __version__
from .config import Settings, configure_logging
from .detector import detect_problems
from .io_utils import InputValidationError, export_table, parse_upload, sanitize_filename
from .models import (
    DatasetInfo,
    FileFormat,
    HealthResponse,
    InspectResponse,
    MaskOptions,
    MetaResponse,
    Recipe,
    RecipeCreate,
    TransformPreviewResponse,
    TransformStep,
    ValidationResponse,
    ValidationRule,
)
from .samples import BUILTIN_RECIPES, SAMPLE_FILENAME, sample_csv_bytes, sample_table
from .transforms import apply_recipe, validate_table

_START_TIME = time.monotonic()


def _load_recipes_store(settings: Settings) -> dict[str, Recipe]:
    store = {r.id: r for r in BUILTIN_RECIPES}
    if settings.recipes_path and settings.recipes_path.is_dir():
        for p in sorted(settings.recipes_path.glob("*.json")):
            try:
                rec = Recipe.model_validate_json(p.read_text(encoding="utf-8"))
                store[rec.id] = rec
            except Exception:
                continue
    return store


def _save_recipe_disk(settings: Settings, rec: Recipe) -> None:
    if not settings.recipes_path:
        return
    settings.recipes_path.mkdir(parents=True, exist_ok=True)
    safe_id = sanitize_filename(rec.id, "recipe")
    target = (settings.recipes_path / f"{safe_id}.json").resolve()
    if str(target).startswith(str(settings.recipes_path)):
        target.write_text(rec.model_dump_json(indent=2), encoding="utf-8")


async def _read_upload_limited(upload: UploadFile, settings: Settings) -> tuple[bytes, str]:
    data = await upload.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise InputValidationError(
            f"File exceeds the {settings.max_upload_mb} MB upload limit.",
            status_code=413,
            code="file_too_large",
        )
    return data, sanitize_filename(upload.filename, "upload.csv")


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or Settings()
    log = configure_logging(cfg.log_level)
    recipes = _load_recipes_store(cfg)

    app = FastAPI(
        title="Tidelint API",
        version=__version__,
        description=(
            "Stateless self-hosted API to inspect, clean, deduplicate, validate, convert, "
            "and mask personal data in CSV, TSV, Excel (.xlsx), JSON, and JSONL files. "
            "Uploads are processed in memory and never stored by default."
        ),
        openapi_url="/openapi.json",
        docs_url="/docs",
        redoc_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.middleware("http")
    async def security_and_log_mw(request: Request, call_next):
        req_id = uuid.uuid4().hex[:12]
        t0 = time.perf_counter()
        response = await call_next(request)
        ms = round((time.perf_counter() - t0) * 1000, 2)
        response.headers["X-Request-Id"] = req_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        # Metadata only — never log request body, filenames, or PII.
        log.info(
            "http_request",
            extra={
                "meta": {
                    "request_id": req_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status": response.status_code,
                    "duration_ms": ms,
                }
            },
        )
        return response

    @app.exception_handler(InputValidationError)
    async def validation_err_handler(_req: Request, exc: InputValidationError):
        return JSONResponse(status_code=exc.status_code, content={"error": exc.code, "message": exc.message})

    @app.get("/health", response_model=HealthResponse, tags=["system"])
    def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            version=__version__,
            uptime_seconds=round(time.monotonic() - _START_TIME, 2),
        )

    @app.get("/api/v1/meta", response_model=MetaResponse, tags=["system"])
    def meta() -> MetaResponse:
        return MetaResponse(
            version=__version__,
            supported_formats=["csv", "tsv", "xlsx", "json", "jsonl"],
            max_upload_mb=cfg.max_upload_mb,
            max_preview_rows=cfg.max_preview_rows,
            demo_mode=cfg.demo_mode,
        )

    @app.get("/api/v1/sample", response_model=InspectResponse, tags=["sample"])
    def get_sample() -> InspectResponse:
        t0 = time.perf_counter()
        table = sample_table()
        problems = detect_problems(table)
        ms = round((time.perf_counter() - t0) * 1000, 2)
        return InspectResponse(
            dataset=DatasetInfo(
                filename=table.filename,
                format=table.format,
                encoding=table.encoding,
                delimiter=table.delimiter,
                row_count=len(table.rows),
                column_count=len(table.columns),
                columns=table.columns,
                size_bytes=table.size_bytes,
                is_sample=True,
                warnings=table.warnings,
            ),
            problems=problems,
            total_problems=sum(p.count for p in problems),
            preview_rows=table.to_dicts(cfg.max_preview_rows),
            preview_truncated=len(table.rows) > cfg.max_preview_rows,
            duration_ms=ms,
        )

    @app.get("/api/v1/sample/download", tags=["sample"])
    def download_sample() -> Response:
        return Response(
            content=sample_csv_bytes(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{SAMPLE_FILENAME}"'},
        )

    @app.post("/api/v1/inspect", response_model=InspectResponse, tags=["inspect"])
    async def inspect_file(
        file: UploadFile = File(...),
        delimiter: str | None = Form(default=None),
    ) -> InspectResponse:
        t0 = time.perf_counter()
        raw, safe_name = await _read_upload_limited(file, cfg)
        delim = delimiter if delimiter and len(delimiter) == 1 else None
        table = parse_upload(
            raw,
            safe_name,
            max_upload_bytes=cfg.max_upload_bytes,
            max_xlsx_uncompressed_bytes=cfg.max_xlsx_uncompressed_bytes,
            delimiter_override=delim,
        )
        problems = detect_problems(table)
        ms = round((time.perf_counter() - t0) * 1000, 2)
        return InspectResponse(
            dataset=DatasetInfo(
                filename=table.filename,
                format=table.format,
                encoding=table.encoding,
                delimiter=table.delimiter,
                row_count=len(table.rows),
                column_count=len(table.columns),
                columns=table.columns,
                size_bytes=table.size_bytes,
                warnings=table.warnings,
            ),
            problems=problems,
            total_problems=sum(p.count for p in problems),
            preview_rows=table.to_dicts(cfg.max_preview_rows),
            preview_truncated=len(table.rows) > cfg.max_preview_rows,
            duration_ms=ms,
        )

    def _parse_steps(steps_json: str) -> list[TransformStep]:
        try:
            raw = json.loads(steps_json)
            if not isinstance(raw, list):
                raise ValueError("steps must be a JSON array")
            return [TransformStep.model_validate(item) for item in raw]
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            raise InputValidationError(f"Invalid steps JSON: {exc}", code="invalid_steps") from exc

    @app.post("/api/v1/transform", tags=["transform"])
    async def transform_file(
        file: UploadFile = File(...),
        steps: str = Form(..., description="JSON array of TransformStep objects"),
        output_format: FileFormat = Form(default="csv"),
        mode: Literal["download", "preview"] = Form(default="download"),
        delimiter: str | None = Form(default=None),
        encoding: str = Form(default="utf-8"),
        protect_formulas: bool = Form(default=True),
    ):
        raw, safe_name = await _read_upload_limited(file, cfg)
        table = parse_upload(
            raw,
            safe_name,
            max_upload_bytes=cfg.max_upload_bytes,
            max_xlsx_uncompressed_bytes=cfg.max_xlsx_uncompressed_bytes,
        )
        parsed_steps = _parse_steps(steps)
        cleaned, summary = apply_recipe(table, parsed_steps)
        if mode == "preview":
            return TransformPreviewResponse(
                summary=summary,
                columns=cleaned.columns,
                preview_rows=cleaned.to_dicts(cfg.max_preview_rows),
                preview_truncated=len(cleaned.rows) > cfg.max_preview_rows,
            )
        payload, media, ext = export_table(
            cleaned,
            output_format,
            delimiter=delimiter,
            encoding=encoding,
            protect_formulas=protect_formulas,
        )
        stem = sanitize_filename(Path(safe_name).stem, "cleaned")
        return Response(
            content=payload,
            media_type=media,
            headers={
                "Content-Disposition": f'attachment; filename="{stem}_cleaned.{ext}"',
                "X-Tidelint-Rows-Before": str(summary.rows_before),
                "X-Tidelint-Rows-After": str(summary.rows_after),
                "X-Tidelint-Cells-Changed": str(summary.cells_changed),
            },
        )

    @app.post("/api/v1/convert", tags=["convert"])
    async def convert_file(
        file: UploadFile = File(...),
        output_format: FileFormat = Form(...),
        delimiter: str | None = Form(default=None),
        encoding: str = Form(default="utf-8"),
        protect_formulas: bool = Form(default=True),
    ) -> Response:
        raw, safe_name = await _read_upload_limited(file, cfg)
        table = parse_upload(
            raw,
            safe_name,
            max_upload_bytes=cfg.max_upload_bytes,
            max_xlsx_uncompressed_bytes=cfg.max_xlsx_uncompressed_bytes,
        )
        payload, media, ext = export_table(
            table,
            output_format,
            delimiter=delimiter,
            encoding=encoding,
            protect_formulas=protect_formulas,
        )
        stem = sanitize_filename(Path(safe_name).stem, "converted")
        return Response(
            content=payload,
            media_type=media,
            headers={"Content-Disposition": f'attachment; filename="{stem}.{ext}"'},
        )

    @app.post("/api/v1/validate", response_model=ValidationResponse, tags=["validate"])
    async def validate_file(
        file: UploadFile = File(...),
        rules: str = Form(..., description="JSON array of ValidationRule objects"),
    ) -> ValidationResponse:
        t0 = time.perf_counter()
        raw, safe_name = await _read_upload_limited(file, cfg)
        table = parse_upload(
            raw,
            safe_name,
            max_upload_bytes=cfg.max_upload_bytes,
            max_xlsx_uncompressed_bytes=cfg.max_xlsx_uncompressed_bytes,
        )
        try:
            raw_rules = json.loads(rules)
            if not isinstance(raw_rules, list):
                raise ValueError("rules must be a JSON array")
            parsed_rules = [ValidationRule.model_validate(item) for item in raw_rules]
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            raise InputValidationError(f"Invalid rules JSON: {exc}", code="invalid_rules") from exc
        violations, total, truncated = validate_table(table, parsed_rules)
        ms = round((time.perf_counter() - t0) * 1000, 2)
        return ValidationResponse(
            row_count=len(table.rows),
            rules_checked=len(parsed_rules),
            violation_count=total,
            truncated=truncated,
            violations=violations,
            duration_ms=ms,
        )

    @app.post("/api/v1/mask", tags=["mask"])
    async def mask_file(
        file: UploadFile = File(...),
        options: str = Form(default="{}"),
        output_format: FileFormat = Form(default="csv"),
        protect_formulas: bool = Form(default=True),
    ) -> Response:
        raw, safe_name = await _read_upload_limited(file, cfg)
        try:
            opts = MaskOptions.model_validate_json(options)
        except ValidationError as exc:
            raise InputValidationError(f"Invalid mask options: {exc}", code="invalid_options") from exc
        table = parse_upload(
            raw,
            safe_name,
            max_upload_bytes=cfg.max_upload_bytes,
            max_xlsx_uncompressed_bytes=cfg.max_xlsx_uncompressed_bytes,
        )
        cleaned, summary = apply_recipe(table, [TransformStep(op="mask_pii", params=opts.model_dump())])
        payload, media, ext = export_table(cleaned, output_format, protect_formulas=protect_formulas)
        stem = sanitize_filename(Path(safe_name).stem, "masked")
        return Response(
            content=payload,
            media_type=media,
            headers={
                "Content-Disposition": f'attachment; filename="{stem}_masked.{ext}"',
                "X-Tidelint-Cells-Changed": str(summary.cells_changed),
            },
        )

    @app.get("/api/v1/recipes", response_model=list[Recipe], tags=["recipes"])
    def list_recipes() -> list[Recipe]:
        return list(recipes.values())

    @app.post("/api/v1/recipes", response_model=Recipe, status_code=201, tags=["recipes"])
    def create_recipe(payload: RecipeCreate) -> Recipe:
        rid = f"rec-{uuid.uuid4().hex[:8]}"
        rec = Recipe(
            id=rid,
            name=payload.name.strip(),
            description=payload.description.strip(),
            steps=payload.steps,
            builtin=False,
            created_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        )
        recipes[rid] = rec
        _save_recipe_disk(cfg, rec)
        return rec

    @app.delete("/api/v1/recipes/{recipe_id}", tags=["recipes"])
    def delete_recipe(recipe_id: str):
        rec = recipes.get(recipe_id)
        if not rec:
            raise HTTPException(status_code=404, detail="Recipe not found")
        if rec.builtin:
            raise HTTPException(status_code=400, detail="Built-in recipes cannot be deleted")
        recipes.pop(recipe_id, None)
        if cfg.recipes_path:
            p = (cfg.recipes_path / f"{sanitize_filename(recipe_id)}.json").resolve()
            if str(p).startswith(str(cfg.recipes_path)) and p.is_file():
                p.unlink()
        return {"deleted": recipe_id}

    # Serve built React frontend in single-container Docker mode
    if cfg.static_dir and Path(cfg.static_dir).is_dir():
        static_root = Path(cfg.static_dir).resolve()
        assets_dir = static_root / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def spa_fallback(full_path: str):
            candidate = (static_root / full_path).resolve()
            if full_path and str(candidate).startswith(str(static_root)) and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(static_root / "index.html")

    return app


app = create_app()
