"""Pure, deterministic data cleaning, validation, and recipe execution transforms."""

from __future__ import annotations

import re
import time
import unicodedata
from datetime import datetime
from typing import Any

from .io_utils import TableData, is_formula_risk, neutralize_csv_cell
from .models import StepSummary, TransformStep, TransformSummary, ValidationRule, ValidationViolation
from .pii import EMAIL_RE, mask_value

_MULTI_SPACE_RE = re.compile(r"\s+")
_NULL_SENTINELS = {"n/a", "na", "null", "none", "nil", "-", "--", "nan", "#n/a", "undefined"}
_TRUE_VALS = {"true", "yes", "y", "1", "on", "checked", "t"}
_FALSE_VALS = {"false", "no", "n", "0", "off", "unchecked", "f"}
_CURRENCY_RE = re.compile(r"^[\s$€£₹¥]*([+-]?\d{1,3}(?:,\d{3})*(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*$")
_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_DATE_FORMATS = (
    "%Y-%m-%d",
    "%Y/%m/%d",
    "%Y.%m.%d",
    "%m/%d/%Y",
    "%d/%m/%Y",
    "%m-%d-%Y",
    "%d-%m-%Y",
    "%d.%m.%Y",
    "%b %d, %Y",
    "%B %d, %Y",
    "%d %b %Y",
    "%d %B %Y",
    "%d-%b-%Y",
    "%Y-%m-%dT%H:%M:%S",
    "%Y-%m-%d %H:%M:%S",
)

_SMART_TRANS = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u00a0": " ",
    }
)


def parse_date_to_iso(value: str, *, dayfirst: bool = False) -> str | None:
    s = value.strip()
    if not s:
        return None
    if _ISO_DATE_RE.match(s):
        return s
    # Handle ambiguous slash/dash dates with explicit dayfirst preference
    slash = re.fullmatch(r"(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})", s)
    if slash:
        a, b, y = int(slash.group(1)), int(slash.group(2)), int(slash.group(3))
        if a > 12 and 1 <= b <= 12:
            d, m = a, b
        elif b > 12 and 1 <= a <= 12:
            m, d = a, b
        else:
            d, m = (a, b) if dayfirst else (b, a)
        try:
            return datetime(y, m, d).strftime("%Y-%m-%d")
        except ValueError:
            return None
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def _col_indices(table: TableData, columns: list[str] | None) -> list[int]:
    if not columns:
        return list(range(len(table.columns)))
    wanted = set(columns)
    return [i for i, c in enumerate(table.columns) if c in wanted]


def normalize_cell(value: str, *, case: str | None = None) -> str:
    s = unicodedata.normalize("NFC", value).translate(_SMART_TRANS)
    s = _MULTI_SPACE_RE.sub(" ", s).strip()
    if case == "lower":
        s = s.lower()
    elif case == "upper":
        s = s.upper()
    elif case == "title":
        s = s.title()
    return s


def op_trim_normalize(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("columns"))
    case = params.get("case")
    changed = 0
    for row in table.rows:
        for i in idxs:
            new_v = normalize_cell(row[i], case=case)
            if new_v != row[i]:
                row[i] = new_v
                changed += 1
    return StepSummary(op="trim_normalize", cells_changed=changed)


def op_drop_empty_rows(table: TableData, _params: dict[str, Any]) -> StepSummary:
    before = len(table.rows)
    table.rows = [r for r in table.rows if any(c.strip() for c in r)]
    return StepSummary(op="drop_empty_rows", rows_removed=before - len(table.rows))


def op_dedupe(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("subset"))
    keep = params.get("keep", "first")
    case_insensitive = bool(params.get("case_insensitive", True))

    def key_of(row: list[str]) -> tuple[str, ...]:
        vals = [row[i].strip() for i in idxs]
        return tuple(v.lower() for v in vals) if case_insensitive else tuple(vals)

    before = len(table.rows)
    if keep == "last":
        seen: set[tuple[str, ...]] = set()
        kept: list[list[str]] = []
        for row in reversed(table.rows):
            k = key_of(row)
            if k not in seen:
                seen.add(k)
                kept.append(row)
        kept.reverse()
        table.rows = kept
    else:
        seen = set()
        kept = []
        for row in table.rows:
            k = key_of(row)
            if k not in seen:
                seen.add(k)
                kept.append(row)
        table.rows = kept
    return StepSummary(op="dedupe", rows_removed=before - len(table.rows))


def op_normalize_nulls(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("columns"))
    sentinels = {str(s).strip().lower() for s in params.get("sentinels", _NULL_SENTINELS)}
    changed = 0
    for row in table.rows:
        for i in idxs:
            if row[i].strip().lower() in sentinels and row[i] != "":
                row[i] = ""
                changed += 1
    return StepSummary(op="normalize_nulls", cells_changed=changed)


def op_fix_dates(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("columns"))
    dayfirst = bool(params.get("dayfirst", False))
    changed = 0
    for row in table.rows:
        for i in idxs:
            iso = parse_date_to_iso(row[i], dayfirst=dayfirst)
            if iso and iso != row[i]:
                row[i] = iso
                changed += 1
    return StepSummary(op="fix_dates", cells_changed=changed)


def op_fix_numbers(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("columns"))
    changed = 0
    for row in table.rows:
        for i in idxs:
            m = _CURRENCY_RE.match(row[i])
            if m:
                cleaned = m.group(1).replace(",", "")
                if cleaned != row[i]:
                    row[i] = cleaned
                    changed += 1
    return StepSummary(op="fix_numbers", cells_changed=changed)


def op_normalize_booleans(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("columns"))
    changed = 0
    for row in table.rows:
        for i in idxs:
            low = row[i].strip().lower()
            if low in _TRUE_VALS and row[i] != "true":
                row[i] = "true"
                changed += 1
            elif low in _FALSE_VALS and row[i] != "false":
                row[i] = "false"
                changed += 1
    return StepSummary(op="normalize_booleans", cells_changed=changed)


def op_mask_pii(table: TableData, params: dict[str, Any]) -> StepSummary:
    idxs = _col_indices(table, params.get("columns"))
    types = params.get("types")
    strategy = params.get("strategy", "partial")
    custom_regex = params.get("custom_regex")
    changed = 0
    for row in table.rows:
        for i in idxs:
            new_v, matched = mask_value(row[i], types=types, strategy=strategy, custom_regex=custom_regex)
            if matched and new_v != row[i]:
                row[i] = new_v
                changed += 1
    return StepSummary(op="mask_pii", cells_changed=changed)


def op_neutralize_formulas(table: TableData, _params: dict[str, Any]) -> StepSummary:
    changed = 0
    for row in table.rows:
        for i, val in enumerate(row):
            if is_formula_risk(val):
                row[i] = neutralize_csv_cell(val)
                changed += 1
    return StepSummary(op="neutralize_formulas", cells_changed=changed)


_OPS = {
    "trim_normalize": op_trim_normalize,
    "drop_empty_rows": op_drop_empty_rows,
    "dedupe": op_dedupe,
    "normalize_nulls": op_normalize_nulls,
    "fix_dates": op_fix_dates,
    "fix_numbers": op_fix_numbers,
    "normalize_booleans": op_normalize_booleans,
    "mask_pii": op_mask_pii,
    "neutralize_formulas": op_neutralize_formulas,
}


def apply_recipe(table: TableData, steps: list[TransformStep]) -> tuple[TableData, TransformSummary]:
    t0 = time.perf_counter()
    out = table.copy()
    rows_before = len(out.rows)
    step_summaries: list[StepSummary] = []
    formula_protected = False
    for step in steps:
        if not step.enabled:
            continue
        fn = _OPS[step.op]
        ss = fn(out, step.params or {})
        step_summaries.append(ss)
        if step.op == "neutralize_formulas":
            formula_protected = True
    ms = round((time.perf_counter() - t0) * 1000, 2)
    return out, TransformSummary(
        rows_before=rows_before,
        rows_after=len(out.rows),
        rows_removed=rows_before - len(out.rows),
        cells_changed=sum(s.cells_changed for s in step_summaries),
        steps=step_summaries,
        duration_ms=ms,
        formula_protected=formula_protected,
    )


def validate_table(
    table: TableData, rules: list[ValidationRule], *, max_violations: int = 500
) -> tuple[list[ValidationViolation], int, bool]:
    col_map = {c: i for i, c in enumerate(table.columns)}
    violations: list[ValidationViolation] = []
    total = 0

    for rule in rules:
        if rule.column not in col_map:
            total += 1
            if len(violations) < max_violations:
                violations.append(
                    ValidationViolation(
                        row=0,
                        column=rule.column,
                        rule=rule.rule,
                        value="",
                        message=f"Column '{rule.column}' not found in file.",
                    )
                )
            continue
        ci = col_map[rule.column]
        seen: set[str] = set()
        compiled = None
        if rule.rule == "regex" and rule.pattern and len(rule.pattern) <= 200:
            try:
                compiled = re.compile(rule.pattern)
            except re.error as exc:
                total += 1
                if len(violations) < max_violations:
                    violations.append(
                        ValidationViolation(
                            row=0,
                            column=rule.column,
                            rule="regex",
                            value=rule.pattern,
                            message=f"Invalid regex: {exc}",
                        )
                    )
                continue

        allowed = {v.strip() for v in (rule.allowed_values or [])}
        for ridx, row in enumerate(table.rows, 1):
            val = row[ci]
            msg: str | None = None
            if rule.rule == "required" and not val.strip():
                msg = rule.message or "Value is required."
            elif rule.rule == "unique":
                key = val.strip().lower()
                if key:
                    if key in seen:
                        msg = rule.message or "Duplicate value in unique column."
                    else:
                        seen.add(key)
            elif rule.rule == "email" and val.strip() and not EMAIL_RE.fullmatch(val.strip()):
                msg = rule.message or "Invalid email format."
            elif rule.rule == "date_iso" and val.strip() and not _ISO_DATE_RE.match(val.strip()):
                msg = rule.message or "Date is not ISO-8601 (YYYY-MM-DD)."
            elif rule.rule == "enum" and val.strip() and val.strip() not in allowed:
                msg = rule.message or f"Value must be one of: {', '.join(sorted(allowed)[:6])}."
            elif rule.rule == "regex" and compiled and val.strip() and not compiled.search(val):
                msg = rule.message or f"Does not match pattern '{rule.pattern}'."
            elif rule.rule == "range" and val.strip():
                try:
                    num = float(val.replace(",", "").lstrip("$€£₹¥"))
                    if (rule.min_value is not None and num < rule.min_value) or (
                        rule.max_value is not None and num > rule.max_value
                    ):
                        msg = rule.message or f"Value out of range [{rule.min_value}, {rule.max_value}]."
                except ValueError:
                    msg = rule.message or "Expected a numeric value."
            if msg:
                total += 1
                if len(violations) < max_violations:
                    violations.append(
                        ValidationViolation(
                            row=ridx, column=rule.column, rule=rule.rule, value=val, message=msg
                        )
                    )

    return violations, total, total > max_violations
