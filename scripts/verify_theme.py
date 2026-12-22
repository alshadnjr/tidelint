#!/usr/bin/env python3
"""Playwright site-wide theme audit, WCAG/palette computed-color check, screenshots & social preview."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
TOKENS_CSS = ROOT / "web" / "src" / "tokens.css"
SHOTS = ROOT / "docs" / "screenshots"
ASSETS = ROOT / "docs" / "assets"
BASE = "http://127.0.0.1:8000"

CHROMIUM_CANDIDATES = sorted(
    Path.home().glob("Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
)


def parse_palette() -> tuple[set[str], set[str]]:
    css = TOKENS_CSS.read_text(encoding="utf-8")

    def extract_rgb_set(theme: str) -> set[str]:
        m = re.search(rf'\[data-theme="{theme}"\]\s*\{{([^}}]+)\}}', css, re.S)
        assert m, f"Missing {theme} block in tokens.css"
        allowed: set[str] = set()
        for hm in re.finditer(r"#[0-9a-fA-F]{6}\b", m.group(1)):
            h = hm.group(0).lstrip("#")
            r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
            allowed.add(f"{r},{g},{b}")
        for rm in re.finditer(r"rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*/", m.group(1)):
            allowed.add(f"{rm.group(1)},{rm.group(2)},{rm.group(3)}")
        return allowed

    return extract_rgb_set("light"), extract_rgb_set("dark")


def audit_computed_colors(page, allowed_rgb: set[str], label: str) -> list[dict]:
    js = """(allowedList) => {
      const allowed = new Set(allowedList);
      const parseRgb = (s) => {
        if (!s || s === 'transparent' || s === 'none') return null;
        const m = s.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
        if (!m) return null;
        if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
        return `${m[1]},${m[2]},${m[3]}`;
      };
      const violations = [];
      const seen = new Set();
      const props = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor'];
      const els = document.querySelectorAll('*');
      for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
        for (const p of props) {
          const v = cs[p];
          if (p.includes('border') && p !== 'borderColor') {
            const wProp = p.replace('Color', 'Width');
            if (parseFloat(cs[wProp]) === 0) continue;
          }
          if (p === 'outlineColor' && (cs.outlineStyle === 'none' || parseFloat(cs.outlineWidth) === 0)) continue;
          const rgb = parseRgb(v);
          if (!rgb) continue;
          if (!allowed.has(rgb)) {
            const key = `${el.tagName}|${p}|${rgb}`;
            if (!seen.has(key)) {
              seen.add(key);
              violations.push({
                tag: el.tagName.toLowerCase(),
                prop: p,
                value: v,
                cls: String(el.className || '').slice(0, 60),
                text: (el.innerText || '').trim().slice(0, 30),
              });
            }
          }
        }
      }
      return violations;
    }"""
    return page.evaluate(js, sorted(allowed_rgb))


def set_theme(page, theme: str) -> None:
    page.evaluate(
        """(t) => {
          localStorage.setItem('tidelint_settings_v1', JSON.stringify({
            theme: t, defaultMaskStrategy: 'partial', maskPreviewByDefault: true,
            maxPreviewRows: 200, protectFormulas: true, customPiiRegex: ''
          }));
          document.documentElement.setAttribute('data-theme', t);
        }""",
        theme,
    )
    page.wait_for_timeout(120)


def generate_social_preview(browser) -> None:
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    html = """<!doctype html>
    <html><head><meta charset="utf-8"><style>
      html, body { margin: 0; padding: 0; width: 1200px; height: 630px; font-family: "IBM Plex Sans", system-ui, sans-serif; background: #F0F9FF; color: #0B2033; overflow: hidden; }
      .bar { background: #38BDF8; border-bottom: 2px solid #0B2033; padding: 48px 64px; }
      .brand { display: flex; align-items: center; gap: 16px; margin-bottom: 36px; font-size: 28px; font-weight: 700; }
      .logo { width: 44px; height: 44px; border-radius: 6px; background: #0B2033; display: flex; flex-direction: column; justify-content: center; gap: 5px; padding: 0 9px; box-sizing: border-box; position: relative; }
      .l1 { height: 4px; width: 26px; background: #FFFFFF; border-radius: 2px; }
      .l2 { height: 4px; width: 19px; background: #FFFFFF; border-radius: 2px; }
      .l3 { height: 4px; width: 12px; background: #FFFFFF; border-radius: 2px; }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: #38BDF8; position: absolute; right: 9px; bottom: 10px; }
      h1 { font-size: 62px; line-height: 1.06; margin: 0 0 18px 0; letter-spacing: -0.03em; font-weight: 700; }
      .sub { font-size: 24px; line-height: 1.4; margin: 0; max-width: 900px; color: #0B2033; }
      .body { padding: 36px 64px; display: flex; gap: 18px; align-items: center; }
      .pill { background: #FFFFFF; border: 1px solid #0284C7; border-radius: 4px; padding: 12px 18px; font-family: "IBM Plex Mono", monospace; font-size: 16px; font-weight: 500; color: #0B2033; }
      .pill.accent { background: #7DD3FC; border: 1px solid #0B2033; border-bottom: 2px solid #0B2033; }
      .foot { position: absolute; left: 0; right: 0; bottom: 0; background: #E0F2FE; border-top: 2px solid #38BDF8; padding: 18px 64px; display: flex; justify-content: space-between; font-size: 17px; font-weight: 600; color: #0369A1; }
    </style></head>
    <body>
      <div class="bar">
        <div class="brand"><div class="logo"><div class="l1"></div><div class="l2"></div><div class="l3"></div><div class="dot"></div></div>Tidelint</div>
        <h1>Clean messy spreadsheets<br>in seconds, safely.</h1>
        <p class="sub">Self-hosted web app and stateless OpenAPI REST API for CSV, Excel, and JSON.</p>
      </div>
      <div class="body">
        <div class="pill accent">Zero telemetry</div>
        <div class="pill">PII masked by default</div>
        <div class="pill">Formula-safe CSV</div>
        <div class="pill">JSON recipes + curl</div>
      </div>
      <div class="foot"><span>github.com/alshadnjr/tidelint</span><span>Processed locally or in memory, never stored</span></div>
    </body></html>"""
    page.set_content(html)
    page.wait_for_timeout(100)
    ASSETS.mkdir(parents=True, exist_ok=True)
    out = ASSETS / "social-preview.png"
    page.screenshot(path=str(out))
    page.close()
    print(f"Generated social preview: {out}")


def main() -> int:
    SHOTS.mkdir(parents=True, exist_ok=True)
    light_rgb, dark_rgb = parse_palette()
    exe = str(CHROMIUM_CANDIDATES[-1]) if CHROMIUM_CANDIDATES else None
    all_violations: dict[str, list[dict]] = {}
    saved_shots: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        generate_social_preview(browser)

        for theme, allowed in [("light", light_rgb), ("dark", dark_rgb)]:
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            page = ctx.new_page()
            page.goto(f"{BASE}/", wait_until="networkidle")
            set_theme(page, theme)

            # 1. Landing page
            page.goto(f"{BASE}/", wait_until="networkidle")
            set_theme(page, theme)
            page.wait_for_timeout(250)
            shot = SHOTS / f"landing-{theme}.png"
            page.screenshot(path=str(shot), full_page=True)
            saved_shots.append(str(shot.relative_to(ROOT)))
            v = audit_computed_colors(page, allowed, f"landing_{theme}")
            if v:
                all_violations[f"landing_{theme}"] = v

            # 2. Start / Upload screen
            page.goto(f"{BASE}/app", wait_until="networkidle")
            set_theme(page, theme)
            page.wait_for_timeout(200)
            shot = SHOTS / f"start-{theme}.png"
            page.screenshot(path=str(shot))
            saved_shots.append(str(shot.relative_to(ROOT)))
            v = audit_computed_colors(page, allowed, f"start_{theme}")
            if v:
                all_violations[f"start_{theme}"] = v

            # 3. Three-pane Workspace (sample file loaded)
            page.get_by_role("button", name="Try a sample file (synthetic data)").click()
            page.get_by_role("grid", name="Dataset preview").wait_for()
            page.wait_for_timeout(300)
            shot = SHOTS / f"workspace-{theme}.png"
            page.screenshot(path=str(shot))
            saved_shots.append(str(shot.relative_to(ROOT)))
            v = audit_computed_colors(page, allowed, f"workspace_{theme}")
            if v:
                all_violations[f"workspace_{theme}"] = v

            # 4. Modals & command palette
            page.get_by_role("button", name="Export").click()
            page.get_by_role("dialog", name="Export cleaned file").wait_for()
            page.wait_for_timeout(150)
            v = audit_computed_colors(page, allowed, f"modal_export_{theme}")
            if v:
                all_violations[f"modal_export_{theme}"] = v
            page.get_by_role("button", name="Close export dialog").click()

            page.get_by_role("button", name="Open command palette" if False else "Cmd+K: open command palette").click()
            page.get_by_role("dialog", name="Command palette").wait_for()
            page.wait_for_timeout(150)
            v = audit_computed_colors(page, allowed, f"modal_palette_{theme}")
            if v:
                all_violations[f"modal_palette_{theme}"] = v
            page.keyboard.press("Escape")

            page.get_by_role("button", name="Keyboard shortcuts").click()
            page.get_by_role("dialog", name="Keyboard shortcuts").wait_for()
            page.wait_for_timeout(150)
            v = audit_computed_colors(page, allowed, f"modal_shortcuts_{theme}")
            if v:
                all_violations[f"modal_shortcuts_{theme}"] = v
            page.keyboard.press("Escape")

            # Apply 1 fix so Recipe modal opens & is audited
            page.get_by_role("button", name="Apply fix").click()
            page.wait_for_timeout(250)
            page.get_by_role("button", name="Save as recipe", exact=True).click()
            page.get_by_role("dialog", name="Save as recipe").wait_for()
            page.wait_for_timeout(150)
            v = audit_computed_colors(page, allowed, f"modal_recipe_{theme}")
            if v:
                all_violations[f"modal_recipe_{theme}"] = v
            page.get_by_role("button", name="Close recipe dialog").click()

            # 5. Secondary routes
            for route, name in [
                ("/recipes", "recipes"),
                ("/api-docs", "api-docs"),
                ("/settings", "settings"),
                ("/about", "about"),
            ]:
                page.goto(f"{BASE}{route}", wait_until="networkidle")
                set_theme(page, theme)
                page.wait_for_timeout(250)
                shot = SHOTS / f"{name}-{theme}.png"
                page.screenshot(path=str(shot), full_page=True)
                saved_shots.append(str(shot.relative_to(ROOT)))
                v = audit_computed_colors(page, allowed, f"{name}_{theme}")
                if v:
                    all_violations[f"{name}_{theme}"] = v

            ctx.close()

        browser.close()

    out_json = Path("/tmp/tidelint_theme_audit.json")
    out_json.write_text(
        json.dumps({"screenshots": saved_shots, "violations": all_violations}, indent=2),
        encoding="utf-8",
    )
    print(f"Captured {len(saved_shots)} screenshots into docs/screenshots/")
    if all_violations:
        print(f"THEME AUDIT FAILED across {len(all_violations)} view(s):")
        print(json.dumps(all_violations, indent=2))
        return 1

    print("THEME AUDIT PASSED: 0 off-palette computed colors across all routes, states & modals (light + dark).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
