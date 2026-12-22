"""Explicitly labelled synthetic sample dataset and built-in recipes."""

from __future__ import annotations

import csv
import io

from .io_utils import TableData
from .models import Recipe, TransformStep

SAMPLE_FILENAME = "sample_customers_synthetic.csv"

SAMPLE_COLUMNS = [
    "customer_id",
    "full_name",
    "email",
    "phone",
    "joined_date",
    "amount_due",
    "active",
    "notes",
]

SAMPLE_ROWS: list[list[str]] = [
    [
        "C-1001",
        "  Asha   Verma ",
        "asha.verma@example.com",
        "+91 98765 43210",
        "03/14/2026",
        "$1,250.50",
        "YES",
        "VIP account",
    ],
    [
        "C-1002",
        "Rohan Mehta",
        "rohan.mehta@example.org",
        "415-555-0142",
        "2026-03-15",
        "€420.00",
        "true",
        "“Call back” Monday",
    ],
    [
        "C-1001",
        "  Asha   Verma ",
        "asha.verma@example.com",
        "+91 98765 43210",
        "03/14/2026",
        "$1,250.50",
        "YES",
        "VIP account",
    ],
    [
        "C-1003",
        "Priya Nair",
        "priya.nair@example.net",
        "+44 7700 900123",
        "14-Mar-2026",
        "₹8,900",
        "1",
        "SSN 123-45-6789 on file",
    ],
    ["C-1004", "David Kim", "not-an-email", "N/A", "2026/03/16", "0", "no", "=CMD|' /C calc'!A0"],
    ["", "", "", "", "", "", "", ""],
    ["C-1005", "Maya   Patel", "maya@example.com", "212.555.0199", "March 17, 2026", "$99.99", "Y", "null"],
    [
        "C-1006",
        "Liam O\u2019Connor",
        "liam.oconnor@example.com",
        "+1 650 555 0118",
        "03/18/2026",
        "$2,400.00",
        "0",
        "IP 192.168.1.44",
    ],
    [
        "C-1007",
        "Sofia Alvarez  ",
        "sofia.a@example.org",
        "98765-43219",
        "2026-03-19",
        "none",
        "FALSE",
        "Standard tier",
    ],
    [
        "C-1008",
        "Noah Chen",
        "noah.chen@example.com",
        "555-019-2834",
        "2026-03-20",
        "$310.75",
        "yes",
        "Card 4532 0151 1283 0366",
    ],
    [
        "C-1009",
        "  Hannah   Brooks",
        "hannah@example.co",
        "+91 91234 56789",
        "03/21/2026",
        "£150.25",
        "N",
        "Follow-up pending",
    ],
    ["C-1010", "Arjun Rao", "arjun.rao@example.in", "808-555-0177", "21-Mar-2026", "$580.00", "True", "-"],
]


def sample_table() -> TableData:
    return TableData(
        columns=list(SAMPLE_COLUMNS),
        rows=[list(r) for r in SAMPLE_ROWS],
        format="csv",
        encoding="utf-8",
        delimiter=",",
        filename=SAMPLE_FILENAME,
        size_bytes=len(sample_csv_bytes()),
        is_sample=True,
        warnings=["Synthetic sample data — no real customer records."],
    )


def sample_csv_bytes() -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(SAMPLE_COLUMNS)
    w.writerows(SAMPLE_ROWS)
    return buf.getvalue().encode("utf-8")


BUILTIN_RECIPES: list[Recipe] = [
    Recipe(
        id="builtin-clean-normalize",
        name="Clean & Normalize",
        description=(
            "Trim whitespace and smart quotes, standardize null placeholders, "
            "drop blank rows, and remove duplicates."
        ),
        builtin=True,
        created_at="2026-12-22T00:00:00Z",
        steps=[
            TransformStep(op="trim_normalize", params={}),
            TransformStep(op="normalize_nulls", params={}),
            TransformStep(op="drop_empty_rows", params={}),
            TransformStep(op="dedupe", params={"keep": "first", "case_insensitive": True}),
        ],
    ),
    Recipe(
        id="builtin-pii-safe",
        name="PII Safe Share",
        description=(
            "Mask emails, phones, SSNs, cards, IBANs, IPs, and Aadhaar-like numbers, "
            "then neutralize spreadsheet formulas."
        ),
        builtin=True,
        created_at="2026-12-22T00:00:00Z",
        steps=[
            TransformStep(op="mask_pii", params={"strategy": "partial"}),
            TransformStep(op="neutralize_formulas", params={}),
        ],
    ),
    Recipe(
        id="builtin-finance-prep",
        name="Finance Import Prep",
        description=(
            "Normalize text, ISO-8601 dates, currency numbers, booleans, "
            "drop blanks/duplicates, and protect formulas."
        ),
        builtin=True,
        created_at="2026-12-22T00:00:00Z",
        steps=[
            TransformStep(op="trim_normalize", params={}),
            TransformStep(op="normalize_nulls", params={}),
            TransformStep(op="drop_empty_rows", params={}),
            TransformStep(op="fix_dates", params={"dayfirst": False}),
            TransformStep(op="fix_numbers", params={}),
            TransformStep(op="normalize_booleans", params={}),
            TransformStep(op="dedupe", params={"keep": "first", "case_insensitive": True}),
            TransformStep(op="neutralize_formulas", params={}),
        ],
    ),
]
