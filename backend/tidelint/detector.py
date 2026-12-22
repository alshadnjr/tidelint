"""Automatic dataset problem detection with up to 5 sample before/after previews."""

from __future__ import annotations

import re

from .io_utils import TableData, is_formula_risk, neutralize_csv_cell
from .models import ProblemGroup, SampleChange
from .pii import EMAIL_RE, mask_value
from .transforms import (
    _CURRENCY_RE,
    _FALSE_VALS,
    _NULL_SENTINELS,
    _TRUE_VALS,
    normalize_cell,
    parse_date_to_iso,
)

_MAX_SAMPLES = 5


def _looks_like_date_col(col_name: str, values: list[str]) -> bool:
    if any(k in col_name.lower() for k in ("date", "joined", "created", "updated", "dob", "birth", "time")):
        return True
    non_empty = [v for v in values[:200] if v.strip()]
    if len(non_empty) < 3:
        return False
    hits = sum(1 for v in non_empty if parse_date_to_iso(v) is not None)
    return hits / len(non_empty) >= 0.6


def _looks_like_bool_col(values: list[str]) -> bool:
    non_empty = [v.strip().lower() for v in values[:200] if v.strip()]
    if len(non_empty) < 3:
        return False
    bool_hits = sum(1 for v in non_empty if v in (_TRUE_VALS | _FALSE_VALS))
    uniq = set(non_empty)
    return bool_hits / len(non_empty) >= 0.8 and not uniq.issubset({"true", "false"})


def detect_problems(table: TableData) -> list[ProblemGroup]:
    problems: list[ProblemGroup] = []
    ncols = len(table.columns)

    # 1. PII detection (High)
    pii_samples: list[SampleChange] = []
    pii_cols: set[str] = set()
    pii_count = 0
    pii_types_seen: set[str] = set()
    for ridx, row in enumerate(table.rows, 1):
        for ci in range(ncols):
            val = row[ci]
            if not val:
                continue
            masked, matched = mask_value(val, strategy="partial")
            if matched and masked != val:
                pii_count += 1
                pii_cols.add(table.columns[ci])
                pii_types_seen.update(matched)
                if len(pii_samples) < _MAX_SAMPLES:
                    pii_samples.append(
                        SampleChange(row=ridx, column=table.columns[ci], before=val, after=masked)
                    )
    if pii_count:
        problems.append(
            ProblemGroup(
                id="pii",
                type="pii",
                label="Personal data (PII)",
                severity="high",
                count=pii_count,
                columns=sorted(pii_cols),
                description=(
                    f"Detected {', '.join(sorted(pii_types_seen))} values. "
                    "Mask before sharing outside your team."
                ),
                suggested_op="mask_pii",
                suggested_params={"strategy": "partial"},
                samples=pii_samples,
            )
        )

    # 2. CSV formula injection risk (High)
    f_samples: list[SampleChange] = []
    f_cols: set[str] = set()
    f_count = 0
    for ridx, row in enumerate(table.rows, 1):
        for ci in range(ncols):
            val = row[ci]
            if is_formula_risk(val):
                f_count += 1
                f_cols.add(table.columns[ci])
                if len(f_samples) < _MAX_SAMPLES:
                    f_samples.append(
                        SampleChange(
                            row=ridx, column=table.columns[ci], before=val, after=neutralize_csv_cell(val)
                        )
                    )
    if f_count:
        problems.append(
            ProblemGroup(
                id="formula_injection",
                type="formula_injection",
                label="Spreadsheet formula risk",
                severity="high",
                count=f_count,
                columns=sorted(f_cols),
                description=(
                    "Cells starting with =, +, -, @, tab, or CR can execute formulas in Excel/Sheets."
                ),
                suggested_op="neutralize_formulas",
                suggested_params={},
                samples=f_samples,
            )
        )

    # 3. Duplicate rows (Medium)
    seen: set[tuple[str, ...]] = set()
    dup_count = 0
    dup_samples: list[SampleChange] = []
    for ridx, row in enumerate(table.rows, 1):
        if not any(c.strip() for c in row):
            continue
        key = tuple(c.strip().lower() for c in row)
        if key in seen:
            dup_count += 1
            if len(dup_samples) < _MAX_SAMPLES:
                summary = " | ".join(row[:3])
                dup_samples.append(
                    SampleChange(row=ridx, column="row", before=summary[:80], after="[removed duplicate]")
                )
        else:
            seen.add(key)
    if dup_count:
        problems.append(
            ProblemGroup(
                id="duplicate_rows",
                type="duplicate_rows",
                label="Duplicate rows",
                severity="medium",
                count=dup_count,
                columns=list(table.columns),
                description="Exact duplicate rows (case-insensitive after trimming).",
                suggested_op="dedupe",
                suggested_params={"keep": "first", "case_insensitive": True},
                samples=dup_samples,
            )
        )

    # 4. Mixed date formats (Medium)
    date_count = 0
    date_cols: list[str] = []
    date_samples: list[SampleChange] = []
    for ci, cname in enumerate(table.columns):
        col_vals = [r[ci] for r in table.rows]
        if not _looks_like_date_col(cname, col_vals):
            continue
        col_hits = 0
        for ridx, val in enumerate(col_vals, 1):
            iso = parse_date_to_iso(val)
            if iso and iso != val:
                col_hits += 1
                if len(date_samples) < _MAX_SAMPLES:
                    date_samples.append(SampleChange(row=ridx, column=cname, before=val, after=iso))
        if col_hits:
            date_count += col_hits
            date_cols.append(cname)
    if date_count:
        problems.append(
            ProblemGroup(
                id="mixed_dates",
                type="mixed_dates",
                label="Mixed date formats",
                severity="medium",
                count=date_count,
                columns=date_cols,
                description="Dates not in ISO-8601 (YYYY-MM-DD) format.",
                suggested_op="fix_dates",
                suggested_params={"columns": date_cols, "dayfirst": False},
                samples=date_samples,
            )
        )

    # 5. Messy currency / formatted numbers (Medium)
    num_count = 0
    num_cols: list[str] = []
    num_samples: list[SampleChange] = []
    for ci, cname in enumerate(table.columns):
        col_hits = 0
        for ridx, row in enumerate(table.rows, 1):
            val = row[ci]
            if not val or not re.search(r"[$€£₹¥,]", val):
                continue
            m = _CURRENCY_RE.match(val)
            if m:
                cleaned = m.group(1).replace(",", "")
                if cleaned != val:
                    col_hits += 1
                    if len(num_samples) < _MAX_SAMPLES:
                        num_samples.append(SampleChange(row=ridx, column=cname, before=val, after=cleaned))
        if col_hits:
            num_count += col_hits
            num_cols.append(cname)
    if num_count:
        problems.append(
            ProblemGroup(
                id="messy_numbers",
                type="messy_numbers",
                label="Formatted numbers / currency",
                severity="medium",
                count=num_count,
                columns=num_cols,
                description="Numeric values wrapped with currency symbols or thousands commas.",
                suggested_op="fix_numbers",
                suggested_params={"columns": num_cols},
                samples=num_samples,
            )
        )

    # 6. Messy booleans (Low)
    bool_count = 0
    bool_cols: list[str] = []
    bool_samples: list[SampleChange] = []
    for ci, cname in enumerate(table.columns):
        col_vals = [r[ci] for r in table.rows]
        if not _looks_like_bool_col(col_vals):
            continue
        col_hits = 0
        for ridx, val in enumerate(col_vals, 1):
            low = val.strip().lower()
            target = "true" if low in _TRUE_VALS else ("false" if low in _FALSE_VALS else None)
            if target and val != target:
                col_hits += 1
                if len(bool_samples) < _MAX_SAMPLES:
                    bool_samples.append(SampleChange(row=ridx, column=cname, before=val, after=target))
        if col_hits:
            bool_count += col_hits
            bool_cols.append(cname)
    if bool_count:
        problems.append(
            ProblemGroup(
                id="messy_booleans",
                type="messy_booleans",
                label="Inconsistent booleans",
                severity="low",
                count=bool_count,
                columns=bool_cols,
                description="Boolean values mixed across yes/no, Y/N, 1/0, or uppercase TRUE/FALSE.",
                suggested_op="normalize_booleans",
                suggested_params={"columns": bool_cols},
                samples=bool_samples,
            )
        )

    # 7. Whitespace & Unicode normalization (Low)
    ws_count = 0
    ws_cols: set[str] = set()
    ws_samples: list[SampleChange] = []
    for ridx, row in enumerate(table.rows, 1):
        for ci, val in enumerate(row):
            if not val:
                continue
            norm = normalize_cell(val)
            if norm != val:
                ws_count += 1
                ws_cols.add(table.columns[ci])
                if len(ws_samples) < _MAX_SAMPLES:
                    ws_samples.append(
                        SampleChange(row=ridx, column=table.columns[ci], before=val, after=norm)
                    )
    if ws_count:
        problems.append(
            ProblemGroup(
                id="whitespace_case",
                type="whitespace_case",
                label="Whitespace & smart quotes",
                severity="low",
                count=ws_count,
                columns=sorted(ws_cols),
                description="Leading/trailing spaces, repeated spaces, non-breaking spaces, or curly quotes.",
                suggested_op="trim_normalize",
                suggested_params={},
                samples=ws_samples,
            )
        )

    # 8. Null sentinel strings (Low)
    null_count = 0
    null_cols: set[str] = set()
    null_samples: list[SampleChange] = []
    for ridx, row in enumerate(table.rows, 1):
        for ci, val in enumerate(row):
            if val.strip().lower() in _NULL_SENTINELS and val != "":
                null_count += 1
                null_cols.add(table.columns[ci])
                if len(null_samples) < _MAX_SAMPLES:
                    null_samples.append(
                        SampleChange(row=ridx, column=table.columns[ci], before=val, after="")
                    )
    if null_count:
        problems.append(
            ProblemGroup(
                id="null_sentinels",
                type="null_sentinels",
                label="Placeholder null values",
                severity="low",
                count=null_count,
                columns=sorted(null_cols),
                description="Mixed missing-value strings such as N/A, null, none, or dash.",
                suggested_op="normalize_nulls",
                suggested_params={},
                samples=null_samples,
            )
        )

    # 9. Empty rows (Low)
    empty_count = 0
    empty_samples: list[SampleChange] = []
    for ridx, row in enumerate(table.rows, 1):
        if not any(c.strip() for c in row):
            empty_count += 1
            if len(empty_samples) < _MAX_SAMPLES:
                empty_samples.append(
                    SampleChange(row=ridx, column="row", before="[blank row]", after="[removed]")
                )
    if empty_count:
        problems.append(
            ProblemGroup(
                id="empty_rows",
                type="empty_rows",
                label="Blank rows",
                severity="low",
                count=empty_count,
                columns=[],
                description="Rows containing only empty cells or whitespace.",
                suggested_op="drop_empty_rows",
                suggested_params={},
                samples=empty_samples,
            )
        )

    # 10. Invalid emails in email-like columns (Medium, informational)
    bad_email_count = 0
    bad_email_cols: list[str] = []
    bad_email_samples: list[SampleChange] = []
    for ci, cname in enumerate(table.columns):
        if "email" not in cname.lower() and "mail" not in cname.lower():
            continue
        col_hits = 0
        for ridx, row in enumerate(table.rows, 1):
            v = row[ci].strip()
            if not v or v.lower() in _NULL_SENTINELS:
                continue
            if "***" in v or v.startswith(("[REDACTED:", "hash:")):
                continue
            if not EMAIL_RE.fullmatch(v):
                col_hits += 1
                if len(bad_email_samples) < _MAX_SAMPLES:
                    bad_email_samples.append(
                        SampleChange(row=ridx, column=cname, before=v, after="[needs manual fix]")
                    )
        if col_hits:
            bad_email_count += col_hits
            bad_email_cols.append(cname)
    if bad_email_count:
        problems.append(
            ProblemGroup(
                id="invalid_email",
                type="invalid_email",
                label="Invalid email syntax",
                severity="medium",
                count=bad_email_count,
                columns=bad_email_cols,
                description=(
                    "Values in email column that do not match standard email syntax. Review manually."
                ),
                suggested_op="trim_normalize",
                suggested_params={"columns": bad_email_cols},
                samples=bad_email_samples,
            )
        )

    return problems
