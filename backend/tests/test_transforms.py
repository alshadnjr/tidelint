"""Unit tests for every Tidelint transform, detector rule, PII masker, and validator."""

from __future__ import annotations

from tidelint.detector import detect_problems
from tidelint.io_utils import (
    TableData,
    export_table,
    is_formula_risk,
    neutralize_csv_cell,
    parse_upload,
    sanitize_filename,
)
from tidelint.models import TransformStep, ValidationRule
from tidelint.pii import luhn_valid, mask_value
from tidelint.samples import sample_csv_bytes, sample_table
from tidelint.transforms import apply_recipe, parse_date_to_iso, validate_table


def _tbl(cols: list[str], rows: list[list[str]]) -> TableData:
    return TableData(columns=cols, rows=rows, format="csv")


def test_trim_normalize_and_smart_quotes():
    t = _tbl(["name", "note"], [["  Asha   Verma\u00a0", "\u201cHello\u201d \u2014 o\u2019brien"]])
    out, summary = apply_recipe(t, [TransformStep(op="trim_normalize")])
    assert out.rows == [["Asha Verma", '"Hello" - o\'brien']]
    assert summary.cells_changed == 2


def test_trim_normalize_case():
    t = _tbl(["name"], [["  alice smith "]])
    out, _ = apply_recipe(t, [TransformStep(op="trim_normalize", params={"case": "upper"})])
    assert out.rows == [["ALICE SMITH"]]


def test_drop_empty_rows():
    t = _tbl(["a", "b"], [["1", "2"], ["  ", ""], ["", ""], ["3", "4"]])
    out, summary = apply_recipe(t, [TransformStep(op="drop_empty_rows")])
    assert len(out.rows) == 2
    assert summary.rows_removed == 2


def test_dedupe_first_and_last():
    t = _tbl(["id", "val"], [["A1", "first"], ["a1", "second"], ["B2", "only"]])
    out_first, s1 = apply_recipe(t, [TransformStep(op="dedupe", params={"subset": ["id"], "keep": "first"})])
    assert [r[1] for r in out_first.rows] == ["first", "only"]
    assert s1.rows_removed == 1
    out_last, _ = apply_recipe(t, [TransformStep(op="dedupe", params={"subset": ["id"], "keep": "last"})])
    assert [r[1] for r in out_last.rows] == ["second", "only"]


def test_normalize_nulls():
    t = _tbl(["x"], [["N/A"], ["null"], ["none"], ["-"], ["ok"], [""]])
    out, s = apply_recipe(t, [TransformStep(op="normalize_nulls")])
    assert out.rows == [[""], [""], [""], [""], ["ok"], [""]]
    assert s.cells_changed == 4


def test_fix_dates_iso_and_dayfirst():
    assert parse_date_to_iso("03/14/2026") == "2026-03-14"
    assert parse_date_to_iso("14/03/2026") == "2026-03-14"
    assert parse_date_to_iso("04/05/2026", dayfirst=False) == "2026-04-05"
    assert parse_date_to_iso("04/05/2026", dayfirst=True) == "2026-05-04"
    assert parse_date_to_iso("14-Mar-2026") == "2026-03-14"
    assert parse_date_to_iso("March 17, 2026") == "2026-03-17"
    assert parse_date_to_iso("2026-03-15") == "2026-03-15"
    assert parse_date_to_iso("not-a-date") is None
    t = _tbl(["joined_date"], [["03/14/2026"], ["14-Mar-2026"], ["2026-03-15"]])
    out, s = apply_recipe(t, [TransformStep(op="fix_dates")])
    assert out.rows == [["2026-03-14"], ["2026-03-14"], ["2026-03-15"]]
    assert s.cells_changed == 2


def test_fix_numbers():
    t = _tbl(["amt"], [["$1,250.50"], ["€420.00"], ["₹8,900"], ["-12.50"], ["free"]])
    out, s = apply_recipe(t, [TransformStep(op="fix_numbers")])
    assert out.rows == [["1250.50"], ["420.00"], ["8900"], ["-12.50"], ["free"]]
    assert s.cells_changed == 3


def test_normalize_booleans():
    t = _tbl(["active"], [["YES"], ["Y"], ["1"], ["no"], ["0"], ["N"], ["True"], ["maybe"]])
    out, s = apply_recipe(t, [TransformStep(op="normalize_booleans")])
    assert [r[0] for r in out.rows] == ["true", "true", "true", "false", "false", "false", "true", "maybe"]
    assert s.cells_changed == 7


def test_pii_masking_all_strategies():
    assert luhn_valid("4532015112830366")
    assert not luhn_valid("4532015112830367")

    masked, found = mask_value(
        "alice@example.com / +91 98765 43210 / 123-45-6789 / 192.168.1.44", strategy="partial"
    )
    assert set(found) == {"email", "phone", "ssn", "ipv4"}
    assert "alice@example.com" not in masked
    assert "123-45-6789" not in masked
    assert "a***@example.com" in masked
    assert "***-**-6789" in masked

    redacted, _ = mask_value("bob@test.org", strategy="redact")
    assert redacted == "[REDACTED:email]"

    hashed, _ = mask_value("bob@test.org", strategy="hash")
    assert hashed.startswith("hash:") and len(hashed) == 15

    # Dates must not be misclassified as phone numbers
    unchanged, matched = mask_value("2026-03-14", types=["phone"])
    assert unchanged == "2026-03-14" and matched == []


def test_formula_protection():
    assert is_formula_risk("=CMD|' /C calc'!A0")
    assert is_formula_risk("@SUM(1+1)")
    assert is_formula_risk("+1+1")
    assert not is_formula_risk("-42.50")
    assert not is_formula_risk("+91")
    assert neutralize_csv_cell("=1+1") == "'=1+1"
    t = _tbl(["note"], [["=SUM(A1:A2)"], ["-50.00"], ["safe"]])
    out, s = apply_recipe(t, [TransformStep(op="neutralize_formulas")])
    assert out.rows == [["'=SUM(A1:A2)"], ["-50.00"], ["safe"]]
    assert s.cells_changed == 1


def test_validate_rules():
    t = _tbl(
        ["id", "email", "age", "tier", "joined"],
        [
            ["1", "ok@example.com", "30", "gold", "2026-03-01"],
            ["1", "bad-email", "150", "platinum", "03/02/2026"],
            ["", "", "abc", "gold", ""],
        ],
    )
    rules = [
        ValidationRule(column="id", rule="required"),
        ValidationRule(column="id", rule="unique"),
        ValidationRule(column="email", rule="email"),
        ValidationRule(column="age", rule="range", min_value=0, max_value=120),
        ValidationRule(column="tier", rule="enum", allowed_values=["gold", "silver"]),
        ValidationRule(column="joined", rule="date_iso"),
    ]
    violations, total, truncated = validate_table(t, rules)
    assert not truncated
    assert total == 7
    assert any(v.rule == "unique" and v.row == 2 for v in violations)


def test_detect_problems_on_sample():
    problems = detect_problems(sample_table())
    ids = {p.id for p in problems}
    assert {
        "pii",
        "formula_injection",
        "duplicate_rows",
        "mixed_dates",
        "messy_numbers",
        "messy_booleans",
        "whitespace_case",
        "null_sentinels",
        "empty_rows",
        "invalid_email",
    }.issubset(ids)
    for p in problems:
        assert 1 <= len(p.samples) <= 5


def test_roundtrip_all_formats():
    raw = sample_csv_bytes()
    t = parse_upload(raw, "sample.csv")
    for fmt in ("csv", "tsv", "xlsx", "json", "jsonl"):
        payload, media, ext = export_table(t, fmt, protect_formulas=True)
        assert ext == fmt and len(payload) > 20
        reparsed = parse_upload(payload, f"roundtrip.{ext}")
        assert reparsed.columns == t.columns
        assert len(reparsed.rows) == len(t.rows)
        if fmt in {"csv", "tsv", "xlsx"}:
            # Formula cell neutralized on export
            assert reparsed.rows[4][7].startswith("'")


def test_sanitize_filename_no_traversal():
    assert ".." not in sanitize_filename("../../etc/passwd")
    assert "/" not in sanitize_filename("foo/bar/baz.csv")
    assert "\\" not in sanitize_filename("C:\\secret\\file.csv")
