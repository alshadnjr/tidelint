"""Pydantic v2 request and response schemas for Tidelint."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

FileFormat = Literal["csv", "tsv", "xlsx", "json", "jsonl"]
Severity = Literal["high", "medium", "low"]
MaskStrategy = Literal["partial", "redact", "hash"]
PiiType = Literal["email", "phone", "ssn", "credit_card", "iban", "ipv4", "aadhaar_like", "custom"]
TransformOp = Literal[
    "trim_normalize",
    "drop_empty_rows",
    "dedupe",
    "normalize_nulls",
    "fix_dates",
    "fix_numbers",
    "normalize_booleans",
    "mask_pii",
    "neutralize_formulas",
]
RuleType = Literal["required", "unique", "regex", "range", "enum", "email", "date_iso"]


class SampleChange(BaseModel):
    row: int = Field(..., ge=1, description="1-based data row index")
    column: str
    before: str
    after: str


class ProblemGroup(BaseModel):
    id: str
    type: str
    label: str
    severity: Severity
    count: int = Field(..., ge=0)
    columns: list[str] = Field(default_factory=list)
    description: str
    suggested_op: TransformOp
    suggested_params: dict[str, Any] = Field(default_factory=dict)
    samples: list[SampleChange] = Field(default_factory=list)


class DatasetInfo(BaseModel):
    filename: str
    format: FileFormat
    encoding: str
    delimiter: str | None = None
    row_count: int
    column_count: int
    columns: list[str]
    size_bytes: int
    is_sample: bool = False
    processing_notice: str = "Processed on this server, never stored."
    warnings: list[str] = Field(default_factory=list)


class InspectResponse(BaseModel):
    dataset: DatasetInfo
    problems: list[ProblemGroup]
    total_problems: int
    preview_rows: list[dict[str, str]]
    preview_truncated: bool
    duration_ms: float


class TransformStep(BaseModel):
    op: TransformOp
    params: dict[str, Any] = Field(default_factory=dict)
    enabled: bool = True


class Recipe(BaseModel):
    id: str
    name: str
    description: str = ""
    steps: list[TransformStep] = Field(default_factory=list)
    builtin: bool = False
    created_at: str = ""


class RecipeCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: str = Field("", max_length=300)
    steps: list[TransformStep] = Field(..., min_length=1, max_length=50)


class StepSummary(BaseModel):
    op: TransformOp
    rows_removed: int = 0
    cells_changed: int = 0
    note: str = ""


class TransformSummary(BaseModel):
    rows_before: int
    rows_after: int
    rows_removed: int
    cells_changed: int
    steps: list[StepSummary]
    duration_ms: float
    formula_protected: bool = False


class TransformPreviewResponse(BaseModel):
    summary: TransformSummary
    columns: list[str]
    preview_rows: list[dict[str, str]]
    preview_truncated: bool


class ValidationRule(BaseModel):
    column: str
    rule: RuleType
    min_value: float | None = None
    max_value: float | None = None
    pattern: str | None = None
    allowed_values: list[str] | None = None
    message: str | None = None


class ValidationViolation(BaseModel):
    row: int
    column: str
    rule: RuleType
    value: str
    message: str


class ValidationResponse(BaseModel):
    row_count: int
    rules_checked: int
    violation_count: int
    truncated: bool = False
    violations: list[ValidationViolation]
    duration_ms: float


class MaskOptions(BaseModel):
    types: list[PiiType] = Field(
        default_factory=lambda: ["email", "phone", "ssn", "credit_card", "iban", "ipv4", "aadhaar_like"]
    )
    strategy: MaskStrategy = "partial"
    columns: list[str] | None = None
    custom_regex: str | None = Field(default=None, max_length=200)


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
    uptime_seconds: float
    storage_mode: str = "stateless-in-memory"


class MetaResponse(BaseModel):
    name: str = "Tidelint"
    version: str
    supported_formats: list[FileFormat]
    max_upload_mb: int
    max_preview_rows: int
    storage_mode: str = "stateless-in-memory"
    telemetry: bool = False
    processing_statement: str = (
        "Processed on this server, never stored. In-browser previews parse locally in a Web Worker."
    )
    demo_mode: bool
