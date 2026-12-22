#!/usr/bin/env python3
"""Programmatically verify WCAG 2.2 AA contrast ratios directly from web/src/tokens.css."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS_CSS = ROOT / "web" / "src" / "tokens.css"


def parse_tokens(css: str) -> tuple[dict[str, str], dict[str, str]]:
    light_m = re.search(r'\[data-theme="light"\]\s*\{([^}]+)\}', css, re.S)
    dark_m = re.search(r'\[data-theme="dark"\]\s*\{([^}]+)\}', css, re.S)
    if not light_m or not dark_m:
        raise ValueError("Could not locate light/dark blocks in web/src/tokens.css")

    def extract(block: str) -> dict[str, str]:
        return {
            m.group(1): m.group(2).strip().upper()
            for m in re.finditer(r"--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;", block)
        }

    return extract(light_m.group(1)), extract(dark_m.group(1))


def hex_to_rgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def rel_lum(h: str) -> float:
    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = hex_to_rgb(h)
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def contrast(fg: str, bg: str) -> float:
    l1, l2 = rel_lum(fg), rel_lum(bg)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


TEXT_PAIRINGS = [
    ("body text on bg-page", "text", "bg-page"),
    ("body text on bg-surface", "text", "bg-surface"),
    ("body text on bg-subtle", "text", "bg-subtle"),
    ("text-muted on bg-page", "text-muted", "bg-page"),
    ("text-muted on bg-surface", "text-muted", "bg-surface"),
    ("text-muted on bg-subtle", "text-muted", "bg-subtle"),
    ("brand-ink link on bg-page", "brand-ink", "bg-page"),
    ("brand-ink link on bg-surface", "brand-ink", "bg-surface"),
    ("brand-ink link on bg-subtle", "brand-ink", "bg-subtle"),
    ("text-on-brand on brand", "text-on-brand", "brand"),
    ("text-on-brand on brand-strong (hover)", "text-on-brand", "brand-strong"),
    ("text-on-brand on brand-soft", "text-on-brand", "brand-soft"),
    ("error fg on error bg", "err-fg", "err-bg"),
    ("warning fg on warning bg", "warn-fg", "warn-bg"),
    ("success fg on success bg", "ok-fg", "ok-bg"),
    ("info fg on info bg", "info-fg", "info-bg"),
]

UI_PAIRINGS = [
    ("focus ring (brand-ink) on bg-page", "brand-ink", "bg-page"),
    ("focus ring (brand-ink) on bg-surface", "brand-ink", "bg-surface"),
    ("focus ring (brand-ink) on bg-subtle", "brand-ink", "bg-subtle"),
    ("focus ring (text-on-brand) on brand", "text-on-brand", "brand"),
    ("focus ring (text-on-brand) on brand-soft", "text-on-brand", "brand-soft"),
    ("control border on bg-surface", "border-control", "bg-surface"),
    ("control border on bg-page", "border-control", "bg-page"),
    ("primary btn border on bg-surface", "btn-primary-border", "bg-surface"),
    ("primary btn border on brand", "text-on-brand", "brand"),
    ("error border on bg-surface", "err-bd", "bg-surface"),
    ("warning border on bg-surface", "warn-bd", "bg-surface"),
    ("success border on bg-surface", "ok-bd", "bg-surface"),
]


def main() -> int:
    light, dark = parse_tokens(TOKENS_CSS.read_text(encoding="utf-8"))
    failed = 0

    for theme_name, tokens in [("light", light), ("dark", dark)]:
        print(f"=== {theme_name.upper()} THEME: TEXT CONTRAST (min 4.5:1) ===")
        for label, fg_k, bg_k in TEXT_PAIRINGS:
            fg, bg = tokens[fg_k], tokens[bg_k]
            ratio = contrast(fg, bg)
            ok = ratio >= 4.5
            if not ok:
                failed += 1
            print(f"[{'PASS' if ok else 'FAIL'}] {label:42s} {fg} on {bg} -> {ratio:5.2f}:1")

        print(f"=== {theme_name.upper()} THEME: CONTROLS / FOCUS (min 3.0:1) ===")
        for label, fg_k, bg_k in UI_PAIRINGS:
            fg, bg = tokens[fg_k], tokens[bg_k]
            ratio = contrast(fg, bg)
            ok = ratio >= 3.0
            if not ok:
                failed += 1
            print(f"[{'PASS' if ok else 'FAIL'}] {label:42s} {fg} on {bg} -> {ratio:5.2f}:1")

    print("\n=== GLASS PRIMARY BUTTON CONTRAST (COMPOSITING OVER SKY BANDS, min 4.5:1) ===")
    def blend_hex(fg_h: str, bg_h: str, alpha: float) -> str:
        fr, fg, fb = (int(fg_h.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
        br, bg, bb = (int(bg_h.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
        return f"#{round(fr*alpha+br*(1-alpha)):02X}{round(fg*alpha+bg*(1-alpha)):02X}{round(fb*alpha+bb*(1-alpha)):02X}"

    for bg_k in ("brand", "brand-soft", "brand-strong"):
        for state_lbl, alpha in [("default 55%", 0.55), ("hover 75%", 0.75)]:
            comp = blend_hex("#FFFFFF", light[bg_k], alpha)
            ratio = contrast(light["text-on-brand"], comp)
            ok = ratio >= 4.5
            if not ok:
                failed += 1
            print(f"[{'PASS' if ok else 'FAIL'}] navy on glass {state_lbl} over {bg_k:12s} ({comp}) -> {ratio:5.2f}:1")

    print("\n=== GUARD: SKY BLUE NEVER AS TEXT ON WHITE ===")
    for k in ("brand", "brand-strong", "brand-soft"):
        ratio = contrast(light[k], "#FFFFFF")
        print(f"[INFO] {k:14s} ({light[k]}) on #FFFFFF -> {ratio:5.2f}:1 (disallowed as text)")

    if failed:
        print(f"\nFAILED: {failed} contrast check(s)")
        return 1
    total = (len(TEXT_PAIRINGS) + len(UI_PAIRINGS)) * 2 + 6
    print(f"\nALL {total} CONTRAST CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
