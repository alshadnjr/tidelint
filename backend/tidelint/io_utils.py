"""Safe file parsing, encoding detection, validation, and formula-safe export."""

from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from charset_normalizer import from_bytes
from openpyxl import Workbook, load_workbook

from .models import FileFormat

ALLOWED_EXTENSIONS = {".csv", ".tsv", ".xlsx", ".json", ".jsonl", ".ndjson"}
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")
_SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")
# Allow standard negative numbers like -42 or -3.14 without neutralizing them as formulas.
_NUMERIC_RE = re.compile(r"^[+-]?\d+(?:[.,]\d+)?$")


class InputValidationError(ValueError):
    """Client-visible validation error for uploads or exports."""

    def __init__(self, message: str, status_code: int = 400, code: str = "invalid_input") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


@dataclass
class TableData:
    columns: list[str]
    rows: list[list[str]]
    format: FileFormat
    encoding: str = "utf-8"
    delimiter: str | None = None
    filename: str = "data.csv"
    size_bytes: int = 0
    is_sample: bool = False
    warnings: list[str] = field(default_factory=list)

    def copy(self) -> TableData:
        return TableData(
            columns=list(self.columns),
            rows=[list(r) for r in self.rows],
            format=self.format,
            encoding=self.encoding,
            delimiter=self.delimiter,
            filename=self.filename,
            size_bytes=self.size_bytes,
            is_sample=self.is_sample,
            warnings=list(self.warnings),
        )

    def to_dicts(self, limit: int | None = None) -> list[dict[str, str]]:
        src = self.rows if limit is None else self.rows[:limit]
        return [{col: (r[i] if i < len(r) else "") for i, col in enumerate(self.columns)} for r in src]


def sanitize_filename(raw_name: str | None, fallback: str = "dataset") -> str:
    """Strip any directory/path traversal segments and keep only safe filename chars."""
    base = Path(str(raw_name or fallback)).name
    base = base.replace("\x00", "").strip()
    cleaned = _SAFE_NAME_RE.sub("_", base).strip("._")
    return cleaned[:120] or fallback


def detect_format(filename: str, content: bytes) -> FileFormat:
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise InputValidationError(
            f"Unsupported file type '{ext or 'none'}'. Accepted: .csv, .tsv, .xlsx, .json, .jsonl.",
            status_code=415,
            code="unsupported_format",
        )
    if ext == ".xlsx":
        if not content.startswith(b"PK\x03\x04"):
            raise InputValidationError(
                "This file has an .xlsx extension but is not a valid Excel ZIP archive.",
                status_code=400,
                code="corrupt_xlsx",
            )
        return "xlsx"
    if ext == ".tsv":
        return "tsv"
    if ext in {".jsonl", ".ndjson"}:
        return "jsonl"
    if ext == ".json":
        return "json"
    return "csv"


def decode_bytes(content: bytes) -> tuple[str, str]:
    """Decode bytes cleanly, trying UTF-8 BOM/UTF-8 first, then charset-normalizer."""
    if content.startswith(b"\xef\xbb\xbf"):
        return content.decode("utf-8-sig"), "utf-8-sig"
    if b"\x00" in content[:4096]:
        # UTF-16 check vs binary garbage
        if content.startswith((b"\xff\xfe", b"\xfe\xff")):
            try:
                return content.decode("utf-16"), "utf-16"
            except UnicodeDecodeError as exc:
                raise InputValidationError("Could not decode UTF-16 text.", code="bad_encoding") from exc
        raise InputValidationError(
            "Binary content detected where text was expected. "
            "Please upload a valid CSV, TSV, JSON, or .xlsx file.",
            code="binary_content",
        )
    try:
        return content.decode("utf-8"), "utf-8"
    except UnicodeDecodeError:
        pass
    guess = from_bytes(content[: min(len(content), 262_144)]).best()
    if guess is not None and guess.encoding:
        try:
            return content.decode(guess.encoding), guess.encoding.lower()
        except (UnicodeDecodeError, LookupError):
            pass
    return content.decode("latin-1"), "latin-1"


def _make_unique_headers(raw_headers: list[str]) -> tuple[list[str], list[str]]:
    seen: dict[str, int] = {}
    out: list[str] = []
    warnings: list[str] = []
    for idx, h in enumerate(raw_headers):
        name = str(h if h is not None else "").strip()
        if not name:
            name = f"column_{idx + 1}"
            warnings.append(f"Empty header at column {idx + 1} renamed to '{name}'.")
        if name in seen:
            seen[name] += 1
            new_name = f"{name}_{seen[name]}"
            warnings.append(f"Duplicate header '{name}' renamed to '{new_name}'.")
            out.append(new_name)
        else:
            seen[name] = 1
            out.append(name)
    return out, warnings


def _cell_str(val: Any) -> str:
    if val is None:
        return ""
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, (dict, list)):
        return json.dumps(val, ensure_ascii=False)
    return str(val)


def is_formula_risk(value: str) -> bool:
    if not value or not value.startswith(FORMULA_PREFIXES):
        return False
    # Do not flag plain negative/positive numbers such as "-12.50" as spreadsheet formulas.
    return not (value[0] in ("-", "+") and _NUMERIC_RE.match(value))


def neutralize_csv_cell(value: str) -> str:
    return "'" + value if is_formula_risk(value) else value


def _check_xlsx_zip_safety(content: bytes, max_uncompressed_bytes: int) -> None:
    try:
        with zipfile.ZipFile(io.BytesIO(content)) as zf:
            total = sum(info.file_size for info in zf.infolist())
            if total > max_uncompressed_bytes:
                raise InputValidationError(
                    "Excel archive expands past the safety limit "
                    f"({max_uncompressed_bytes // (1024 * 1024)} MB).",
                    status_code=413,
                    code="xlsx_bomb",
                )
    except zipfile.BadZipFile as exc:
        raise InputValidationError("Corrupted Excel (.xlsx) archive.", code="corrupt_xlsx") from exc


def parse_upload(
    content: bytes,
    filename: str,
    *,
    max_upload_bytes: int = 100 * 1024 * 1024,
    max_xlsx_uncompressed_bytes: int = 250 * 1024 * 1024,
    delimiter_override: str | None = None,
) -> TableData:
    safe_name = sanitize_filename(filename, "upload.csv")
    if len(content) == 0:
        raise InputValidationError("The uploaded file is empty.", code="empty_file")
    if len(content) > max_upload_bytes:
        raise InputValidationError(
            f"File exceeds the {max_upload_bytes // (1024 * 1024)} MB upload limit.",
            status_code=413,
            code="file_too_large",
        )

    fmt = detect_format(safe_name, content)
    if fmt == "xlsx":
        _check_xlsx_zip_safety(content, max_xlsx_uncompressed_bytes)
        try:
            wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        except Exception as exc:
            raise InputValidationError(f"Could not read Excel workbook: {exc}", code="corrupt_xlsx") from exc
        try:
            ws = wb.active
            if ws is None:
                raise InputValidationError("Excel workbook contains no sheets.", code="empty_file")
            iter_rows = ws.iter_rows(values_only=True)
            first = next(iter_rows, None)
            if first is None:
                raise InputValidationError("Excel sheet is empty.", code="empty_file")
            headers, warnings = _make_unique_headers([_cell_str(c) for c in first])
            ncols = len(headers)
            rows: list[list[str]] = []
            for raw in iter_rows:
                vals = [_cell_str(c) for c in raw[:ncols]]
                if len(vals) < ncols:
                    vals.extend([""] * (ncols - len(vals)))
                rows.append(vals)
            if len(wb.sheetnames) > 1:
                warnings.append(f"Loaded first sheet '{ws.title}' of {len(wb.sheetnames)} sheets.")
        finally:
            wb.close()
        return TableData(
            columns=headers,
            rows=rows,
            format="xlsx",
            encoding="xlsx-zip",
            filename=safe_name,
            size_bytes=len(content),
            warnings=warnings,
        )

    text, encoding = decode_bytes(content)
    if not text.strip():
        raise InputValidationError("The uploaded file contains only whitespace.", code="empty_file")

    if fmt in {"csv", "tsv"}:
        delim = delimiter_override if delimiter_override else ("\t" if fmt == "tsv" else None)
        if delim is None:
            sample = text[:8192]
            try:
                dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
                delim = dialect.delimiter
            except csv.Error:
                delim = ","
        reader = csv.reader(io.StringIO(text, newline=""), delimiter=delim)
        raw_header = next(reader, None)
        if not raw_header:
            raise InputValidationError("CSV file has no header row.", code="empty_file")
        headers, warnings = _make_unique_headers(raw_header)
        ncols = len(headers)
        rows = []
        ragged = 0
        for r in reader:
            if len(r) != ncols and not (len(r) == 1 and r[0] == ""):
                ragged += 1
            if len(r) < ncols:
                r = [*r, *([""] * (ncols - len(r)))]
            elif len(r) > ncols:
                r = r[:ncols]
            rows.append(r)
        if ragged:
            warnings.append(f"{ragged} row(s) had a different column count and were padded or trimmed.")
        if encoding not in {"utf-8", "utf-8-sig"}:
            warnings.append(f"Decoded using detected encoding '{encoding}'.")
        return TableData(
            columns=headers,
            rows=rows,
            format=fmt,
            encoding=encoding,
            delimiter=delim,
            filename=safe_name,
            size_bytes=len(content),
            warnings=warnings,
        )

    # JSON / JSONL
    records: list[dict[str, Any]] = []
    warnings: list[str] = []
    if fmt == "json":
        try:
            obj = json.loads(text)
        except json.JSONDecodeError as exc:
            raise InputValidationError(
                f"Invalid JSON: {exc.msg} at line {exc.lineno}.", code="invalid_json"
            ) from exc
        if isinstance(obj, list):
            records = [item if isinstance(item, dict) else {"value": item} for item in obj]
        elif isinstance(obj, dict):
            # Support common wrapped object shape {"data": [...]} or single record
            list_key = next(
                (k for k, v in obj.items() if isinstance(v, list) and all(isinstance(x, dict) for x in v)),
                None,
            )
            if list_key:
                records = obj[list_key]
                warnings.append(f"Extracted {len(records)} rows from JSON property '{list_key}'.")
            else:
                records = [obj]
        else:
            raise InputValidationError("JSON must be an array of objects or an object.", code="invalid_json")
    else:
        bad_lines = 0
        for line in text.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                item = json.loads(line)
                records.append(item if isinstance(item, dict) else {"value": item})
            except json.JSONDecodeError:
                bad_lines += 1
        if bad_lines:
            warnings.append(f"Skipped {bad_lines} malformed JSONL line(s).")
        if not records:
            raise InputValidationError("JSONL file contained no valid JSON records.", code="invalid_json")

    if not records:
        raise InputValidationError("JSON dataset contains zero rows.", code="empty_file")

    cols: list[str] = []
    seen_c: set[str] = set()
    for rec in records:
        for k in rec:
            ks = str(k)
            if ks not in seen_c:
                seen_c.add(ks)
                cols.append(ks)
    headers, hwarn = _make_unique_headers(cols)
    warnings.extend(hwarn)
    rows = [[_cell_str(rec.get(orig, "")) for orig in cols] for rec in records]
    return TableData(
        columns=headers,
        rows=rows,
        format=fmt,
        encoding=encoding,
        filename=safe_name,
        size_bytes=len(content),
        warnings=warnings,
    )


def export_table(
    table: TableData,
    target_format: FileFormat = "csv",
    *,
    delimiter: str | None = None,
    encoding: str = "utf-8",
    protect_formulas: bool = True,
) -> tuple[bytes, str, str]:
    """Serialize TableData to bytes, returning (payload, media_type, file_extension)."""
    enc = encoding.lower()
    if enc not in {"utf-8", "utf-8-sig", "latin-1"}:
        enc = "utf-8"

    def maybe_safe(v: str) -> str:
        return neutralize_csv_cell(v) if protect_formulas else v

    if target_format in {"csv", "tsv"}:
        delim = delimiter if delimiter else ("\t" if target_format == "tsv" else ",")
        if len(delim) != 1:
            delim = ","
        buf = io.StringIO()
        writer = csv.writer(buf, delimiter=delim, lineterminator="\n")
        writer.writerow([maybe_safe(c) for c in table.columns])
        for row in table.rows:
            writer.writerow([maybe_safe(v) for v in row])
        media = "text/tab-separated-values" if target_format == "tsv" else "text/csv"
        return buf.getvalue().encode(enc, errors="replace"), f"{media}; charset={enc}", target_format

    if target_format == "xlsx":
        wb = Workbook(write_only=True)
        ws = wb.create_sheet(title="Cleaned")
        ws.append([maybe_safe(c) for c in table.columns])
        for row in table.rows:
            ws.append([maybe_safe(v) for v in row])
        buf = io.BytesIO()
        wb.save(buf)
        wb.close()
        return (
            buf.getvalue(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "xlsx",
        )

    dicts = table.to_dicts()
    if target_format == "json":
        return json.dumps(dicts, ensure_ascii=False, indent=2).encode("utf-8"), "application/json", "json"
    lines = "\n".join(json.dumps(d, ensure_ascii=False) for d in dicts)
    return lines.encode("utf-8"), "application/x-ndjson", "jsonl"
