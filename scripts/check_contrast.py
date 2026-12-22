#!/usr/bin/env python3
"""Programmatically verify WCAG 2.2 AA contrast ratios for all Tidelint tokens."""

import sys

def hex_to_rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

def rel_lum(h: str) -> float:
    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = hex_to_rgb(h)
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)

def contrast(fg: str, bg: str) -> float:
    l1, l2 = rel_lum(fg), rel_lum(bg)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)

# (label, fg, bg, min_ratio)
CHECKS = [
    # Light theme
    ("light: body on bg", "#0B2033", "#F0F9FF", 4.5),
    ("light: body on surface", "#0B2033", "#FFFFFF", 4.5),
    ("light: muted on bg", "#4A6176", "#F0F9FF", 4.5),
    ("light: muted on surface", "#4A6176", "#FFFFFF", 4.5),
    ("light: white on primary accent (sky-700)", "#FFFFFF", "#0369A1", 4.5),
    ("light: accent link on bg", "#0369A1", "#F0F9FF", 4.5),
    ("light: accent link on surface", "#0369A1", "#FFFFFF", 4.5),
    ("light: chip text (sky-800) on chip bg (sky-100)", "#075985", "#E0F2FE", 4.5),
    ("light: status ok text on ok bg", "#166534", "#ECFDF5", 4.5),
    ("light: status warn text on warn bg", "#92400E", "#FFFBEB", 4.5),
    ("light: status err text on err bg", "#991B1B", "#FEF2F2", 4.5),
    ("light: status info text on info bg", "#075985", "#E0F2FE", 4.5),
    # Dark theme
    ("dark: body on bg", "#E6F1F8", "#0B1620", 4.5),
    ("dark: body on surface", "#E6F1F8", "#112231", 4.5),
    ("dark: muted on bg", "#93ACC2", "#0B1620", 4.5),
    ("dark: muted on surface", "#93ACC2", "#112231", 4.5),
    ("dark: dark text on primary accent (#38BDF8)", "#0B1620", "#38BDF8", 4.5),
    ("dark: accent link on bg", "#38BDF8", "#0B1620", 4.5),
    ("dark: accent link on surface", "#38BDF8", "#112231", 4.5),
    ("dark: chip text on chip bg", "#BAE6FD", "#12324A", 4.5),
    ("dark: status ok text on ok bg", "#86EFAC", "#0E2A1E", 4.5),
    ("dark: status warn text on warn bg", "#FCD34D", "#2B210B", 4.5),
    ("dark: status err text on err bg", "#FCA5A5", "#2F1418", 4.5),
    ("dark: status info text on info bg", "#BAE6FD", "#12324A", 4.5),
]

# Non-text control / border contrast (informative — hairline card borders are decorative, focus rings >= 3:1)
UI_CHECKS = [
    ("light: focus ring on bg", "#0369A1", "#F0F9FF", 3.0),
    ("light: focus ring on surface", "#0369A1", "#FFFFFF", 3.0),
    ("light: input border on surface", "#5E86A3", "#FFFFFF", 3.0),
    ("dark: focus ring on bg", "#38BDF8", "#0B1620", 3.0),
    ("dark: focus ring on surface", "#38BDF8", "#112231", 3.0),
    ("dark: input border on surface", "#4F6F8A", "#112231", 3.0),
]

failed = 0
print("=== WCAG 2.2 AA TEXT CONTRAST (min 4.5:1) ===")
for name, fg, bg, req in CHECKS:
    ratio = contrast(fg, bg)
    ok = ratio >= req
    if not ok:
        failed += 1
    print(f"[{'PASS' if ok else 'FAIL'}] {name:50s} {fg} on {bg} -> {ratio:5.2f}:1 (req >= {req})")

print("\n=== WCAG 2.2 AA NON-TEXT FOCUS / INPUT BOUNDARIES (min 3.0:1) ===")
for name, fg, bg, req in UI_CHECKS:
    ratio = contrast(fg, bg)
    ok = ratio >= req
    if not ok:
        failed += 1
    print(f"[{'PASS' if ok else 'FAIL'}] {name:50s} {fg} on {bg} -> {ratio:5.2f}:1 (req >= {req})")

if failed:
    print(f"\nFAILED: {failed} contrast check(s)")
    sys.exit(1)
print("\nALL CONTRAST CHECKS PASSED.")
