#!/usr/bin/env python3
"""Scan source files, favicon, and built CSS for colors outside web/src/tokens.css."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS_CSS = ROOT / "web" / "src" / "tokens.css"
WEB_SRC = ROOT / "web" / "src"
INDEX_HTML = ROOT / "web" / "index.html"
FAVICON = ROOT / "web" / "public" / "favicon.svg"
DIST_ASSETS = ROOT / "web" / "dist" / "assets"

HEX_RE = re.compile(r"#[0-9a-fA-F]{3,8}\b")
FUNC_COLOR_RE = re.compile(r"\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\s*\([^)]*\)")
GRADIENT_SHADOW_RE = re.compile(r"\b(?:linear-gradient|radial-gradient|conic-gradient|box-shadow|drop-shadow)\s*\(")
LEGACY_VAR_RE = re.compile(r"--tl-(?:bg|surface|border|text|accent|on-accent|chip|deco|ok|warn|err|info|changed|problem)")
DEFAULT_TW_COLOR_RE = re.compile(
    r"\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke)-"
    r"(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)"
    r"(?:-\d{2,3})?(?:/\d+)?\b"
)


def parse_allowed_hexes(css: str) -> set[str]:
    return {m.group(0).lower() for m in HEX_RE.finditer(css)}


def hex_to_rgb_set(hexes: set[str]) -> set[tuple[int, int, int]]:
    out: set[tuple[int, int, int]] = set()
    for h in hexes:
        s = h.lstrip("#")
        if len(s) == 3:
            s = "".join(c * 2 for c in s)
        if len(s) == 6:
            out.add((int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)))
    return out


def main() -> int:
    errors: list[str] = []
    tokens_text = TOKENS_CSS.read_text(encoding="utf-8")
    allowed_hex = parse_allowed_hexes(tokens_text)
    allowed_rgb = hex_to_rgb_set(allowed_hex)

    # 1. Scan source files (excluding tokens.css itself and tokens.test.ts)
    source_files = [INDEX_HTML] + [
        p
        for p in sorted(WEB_SRC.rglob("*"))
        if p.is_file()
        and p.suffix in {".ts", ".tsx", ".css", ".js", ".jsx", ".svg"}
        and p.resolve() != TOKENS_CSS.resolve()
        and p.name != "tokens.test.ts"
    ]

    for path in source_files:
        rel = path.relative_to(ROOT)
        text = path.read_text(encoding="utf-8")
        for i, line in enumerate(text.splitlines(), 1):
            # Ignore JS/CSS single-line comments mentioning tokens? No, scan code strictly
            if m := HEX_RE.search(line):
                errors.append(f"{rel}:{i}: hardcoded hex '{m.group(0)}' outside tokens.css")
            if m := FUNC_COLOR_RE.search(line):
                errors.append(f"{rel}:{i}: hardcoded functional color '{m.group(0)}' outside tokens.css")
            if m := GRADIENT_SHADOW_RE.search(line):
                errors.append(f"{rel}:{i}: disallowed gradient/shadow '{m.group(0)}'")
            if m := LEGACY_VAR_RE.search(line):
                errors.append(f"{rel}:{i}: legacy variable '{m.group(0)}' (use tokens.css names)")
            if path.suffix in {".tsx", ".jsx", ".html"}:
                if m := DEFAULT_TW_COLOR_RE.search(line):
                    errors.append(f"{rel}:{i}: default Tailwind color class '{m.group(0)}'")

    # 2. Scan favicon.svg: allow ONLY exact hexes from tokens.css
    if FAVICON.exists():
        fav_text = FAVICON.read_text(encoding="utf-8")
        for h in HEX_RE.findall(fav_text):
            if h.lower() not in allowed_hex:
                errors.append(f"{FAVICON.relative_to(ROOT)}: off-palette hex '{h}'")

    # 3. Scan built CSS (if built): allow ONLY hex/rgb literals from tokens.css
    # (Skip Tailwind's own internal @property fallback zeros like #0000 / rgb(0 0 0 / 0) transparent.)
    css_files = sorted(DIST_ASSETS.glob("*.css")) if DIST_ASSETS.exists() else []
    for cf in css_files:
        text = cf.read_text(encoding="utf-8")
        for h in set(HEX_RE.findall(text)):
            hl = h.lower()
            if hl in {"#0000", "#00000000", "#ffffff00"}:
                continue
            # Normalize 3-char (#rgb), 4-char (#rgba), and 8-char (#rrggbbaa) hexes to RGB base
            if len(hl) in {4, 5}:
                norm = "#" + "".join(c * 2 for c in hl[1:4])
            elif len(hl) == 9:
                norm = hl[:7]
            else:
                norm = hl
            if norm not in allowed_hex:
                errors.append(f"{cf.relative_to(ROOT)}: off-palette hex '{h}' in built CSS")
        for m in FUNC_COLOR_RE.finditer(text):
            expr = m.group(0)
            nums = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", expr)]
            if expr.startswith("rgb") and len(nums) >= 3:
                trip = (int(nums[0]), int(nums[1]), int(nums[2]))
                # Transparent rgb(0 0 0 / 0) is allowed
                if len(nums) >= 4 and nums[3] == 0:
                    continue
                if trip not in allowed_rgb:
                    errors.append(f"{cf.relative_to(ROOT)}: off-palette color '{expr}' in built CSS")
            elif expr.startswith("hsl"):
                errors.append(f"{cf.relative_to(ROOT)}: disallowed hsl color '{expr}' in built CSS")
        if m := GRADIENT_SHADOW_RE.search(text):
            # Ignore Tailwind utility reset '--tw-box-shadow:0 0 #0000' (not box-shadow())
            errors.append(f"{cf.relative_to(ROOT)}: disallowed gradient/shadow '{m.group(0)}' in built CSS")

    if errors:
        print(f"TOKEN CHECK FAILED ({len(errors)} violation(s)):")
        for e in errors:
            print(f"  - {e}")
        return 1

    print(
        f"TOKEN CHECK PASSED: {len(source_files)} source file(s), "
        f"{'favicon.svg, ' if FAVICON.exists() else ''}"
        f"{len(css_files)} built CSS file(s) clean. "
        f"Allowed tokens: {len(allowed_hex)} hex values."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
