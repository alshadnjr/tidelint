"""Deterministic offline PII detection and masking (partial, redact, hash)."""

from __future__ import annotations

import hashlib
import re

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(r"(?<!\w)(?:\+\d{1,3}[\s.\-]?)?(?:\(?\d{2,4}\)?[\s.\-])?\d{3,5}[\s.\-]?\d{4,6}(?!\w)")
SSN_RE = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")
CC_RE = re.compile(r"\b(?:\d[ \-]?){13,19}\b")
IBAN_RE = re.compile(r"\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b")
IPV4_RE = re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b")
AADHAAR_RE = re.compile(r"\b\d{4}\s\d{4}\s\d{4}\b")


def luhn_valid(digits: str) -> bool:
    if not (13 <= len(digits) <= 19) or not digits.isdigit():
        return False
    total = 0
    for i, ch in enumerate(reversed(digits)):
        n = int(ch)
        if i % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _mask_token(value: str, pii_type: str, strategy: str) -> str:
    if strategy == "redact":
        return f"[REDACTED:{pii_type}]"
    if strategy == "hash":
        digest = hashlib.sha256(value.encode("utf-8")).hexdigest()[:10]
        return f"hash:{digest}"
    # partial strategy (preserves shape without exposing identity)
    if pii_type == "email" and "@" in value:
        local, domain = value.split("@", 1)
        return f"{local[:1]}***@{domain}"
    if pii_type == "ssn":
        return f"***-**-{value[-4:]}"
    if pii_type == "credit_card":
        digits = re.sub(r"\D", "", value)
        return f"**** **** **** {digits[-4:]}"
    if pii_type == "aadhaar_like":
        return f"**** **** {value[-4:]}"
    if pii_type == "iban":
        return f"{value[:4]}****{value[-4:]}"
    if pii_type == "ipv4":
        parts = value.split(".")
        return f"{parts[0]}.{parts[1]}.***.***"
    # phone
    digits = re.sub(r"\D", "", value)
    if len(digits) >= 4:
        return f"{'*' * max(3, len(digits) - 4)}{digits[-4:]}"
    return "****"


def _apply_cc(text: str, strategy: str) -> tuple[str, int]:
    count = 0

    def repl(m: re.Match[str]) -> str:
        nonlocal count
        raw = m.group(0)
        digits = re.sub(r"\D", "", raw)
        if luhn_valid(digits):
            count += 1
            return _mask_token(raw, "credit_card", strategy)
        return raw

    return CC_RE.sub(repl, text), count


def _is_real_phone(raw: str) -> bool:
    digits = re.sub(r"\D", "", raw)
    # Avoid matching dates like 2026-03-14 or pure short IDs.
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw.strip()):
        return False
    return 10 <= len(digits) <= 15


def mask_value(
    text: str,
    types: list[str] | None = None,
    strategy: str = "partial",
    custom_regex: str | None = None,
) -> tuple[str, list[str]]:
    """Return (masked_text, matched_pii_types)."""
    if not text:
        return text, []
    active = set(types or ["email", "phone", "ssn", "credit_card", "iban", "ipv4", "aadhaar_like"])
    out = text
    found: list[str] = []

    has_at = "@" in out
    has_digit = any(ch.isdigit() for ch in out)

    if "email" in active and has_at and EMAIL_RE.search(out):
        found.append("email")
        out = EMAIL_RE.sub(lambda m: _mask_token(m.group(0), "email", strategy), out)
    if has_digit and len(out) >= 7:
        if "ssn" in active and "-" in out and SSN_RE.search(out):
            found.append("ssn")
            out = SSN_RE.sub(lambda m: _mask_token(m.group(0), "ssn", strategy), out)
        if "credit_card" in active and len(out) >= 13:
            out, n = _apply_cc(out, strategy)
            if n:
                found.append("credit_card")
        if "aadhaar_like" in active and len(out) >= 14 and " " in out and AADHAAR_RE.search(out):
            found.append("aadhaar_like")
            out = AADHAAR_RE.sub(lambda m: _mask_token(m.group(0), "aadhaar_like", strategy), out)
        if "iban" in active and len(out) >= 15 and IBAN_RE.search(out):
            found.append("iban")
            out = IBAN_RE.sub(lambda m: _mask_token(m.group(0), "iban", strategy), out)
        if "ipv4" in active and "." in out and IPV4_RE.search(out):
            found.append("ipv4")
            out = IPV4_RE.sub(lambda m: _mask_token(m.group(0), "ipv4", strategy), out)
        if "phone" in active and len(out) >= 10:
            matched_phone = False

            def phone_repl(m: re.Match[str]) -> str:
                nonlocal matched_phone
                raw = m.group(0)
                if _is_real_phone(raw):
                    matched_phone = True
                    return _mask_token(raw, "phone", strategy)
                return raw

            out = PHONE_RE.sub(phone_repl, out)
            if matched_phone:
                found.append("phone")
    if custom_regex and len(custom_regex) <= 200:
        try:
            cre = re.compile(custom_regex)
            if cre.search(out):
                found.append("custom")
                out = cre.sub(lambda m: _mask_token(m.group(0), "custom", strategy), out)
        except re.error:
            pass
    return out, found
