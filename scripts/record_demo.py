#!/usr/bin/env python3
"""Record docs/demo.mp4 (20s, <10 MB) and docs/demo.gif (9s, <10 MB) from real Tidelint runs.

Usage:
  1. Ensure the Tidelint server is running on http://127.0.0.1:8000 (serving web/dist).
  2. Run: python scripts/record_demo.py
Requirements: playwright, pillow, ffmpeg, ffprobe (no drawtext required; captions rendered via Pillow).
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
BASE = "http://127.0.0.1:8000"
WIDTH, HEIGHT = 1280, 720
MP4_OUT = DOCS / "demo.mp4"
GIF_OUT = DOCS / "demo.gif"

# Strict Tidelint token colors for caption overlay bars
NAVY = (11, 32, 51, 245)       # #0B2033
SKY = (56, 189, 248, 255)      # #38BDF8
WHITE = (255, 255, 255, 255)   # #FFFFFF
SUBTLE = (224, 242, 254, 255)  # #E0F2FE


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def render_caption_png(out_path: Path, step: str, text: str) -> None:
    """Render a crisp 1280x60 flat bottom caption bar using Tidelint token colors."""
    bar_h = 56
    img = Image.new("RGBA", (WIDTH, bar_h), NAVY)
    draw = ImageDraw.Draw(img)
    # Top 2px sky-blue rule
    draw.rectangle([0, 0, WIDTH, 2], fill=SKY)

    font_tag = load_font(17)
    font_msg = load_font(21)

    # Step pill in sky-blue with navy text
    pill_w = 112
    draw.rectangle([20, 12, 20 + pill_w, bar_h - 12], fill=SKY)
    bbox = draw.textbbox((0, 0), step, font=font_tag)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((20 + (pill_w - tw) / 2, (bar_h - th) / 2 - 2), step, font=font_tag, fill=(11, 32, 51, 255))

    # Caption message in crisp white
    bbox2 = draw.textbbox((0, 0), text, font=font_msg)
    mh = bbox2[3] - bbox2[1]
    draw.text((20 + pill_w + 18, (bar_h - mh) / 2 - 2), text, font=font_msg, fill=WHITE)
    img.save(out_path)


def find_chromium() -> str | None:
    matches = sorted(
        Path.home().glob(
            "Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/"
            "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
        )
    )
    return str(matches[-1]) if matches else None


def wait_until(target: float) -> None:
    rem = target - time.monotonic()
    if rem > 0:
        time.sleep(rem)


def record_raw_video(rec_dir: Path) -> Path:
    exe = find_chromium()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        ctx = browser.new_context(
            viewport={"width": WIDTH, "height": HEIGHT},
            record_video_dir=str(rec_dir),
            record_video_size={"width": WIDTH, "height": HEIGHT},
        )
        page = ctx.new_page()
        page.goto(f"{BASE}/", wait_until="networkidle")
        t0 = time.monotonic()

        # 0.0s - 5.0s: THE PROBLEM (landing hero + messy sample CSV preview)
        wait_until(t0 + 2.2)
        page.evaluate("window.scrollTo({ top: 380, behavior: 'smooth' })")
        wait_until(t0 + 5.0)

        # 5.0s - 14.0s: RUNNING TIDELINT (load sample, inspect & apply real fixes)
        page.get_by_role("button", name="Try a sample file").click()
        page.get_by_role("grid", name="Dataset preview").wait_for()
        wait_until(t0 + 7.2)

        # Fix 1: Mask PII
        page.get_by_role("button", name="Apply fix").click()
        wait_until(t0 + 9.2)

        # Fix 2: Neutralize formulas
        page.get_by_role("button", name="Spreadsheet formula risk").click()
        wait_until(t0 + 10.2)
        page.get_by_role("button", name="Apply fix").click()
        wait_until(t0 + 11.4)

        # Fix 3: Remove duplicates & normalize dates
        page.get_by_role("button", name="Duplicate rows").click()
        page.get_by_role("button", name="Apply fix").click()
        wait_until(t0 + 12.6)

        page.get_by_role("button", name="Mixed date formats").click()
        page.get_by_role("button", name="Apply fix").click()
        wait_until(t0 + 14.0)

        # 14.0s - 20.0s: THE RESULT (toggle Before/After, Save as recipe w/ curl, Export dialog)
        page.get_by_role("button", name="Viewing: After").click()
        wait_until(t0 + 15.3)
        page.get_by_role("button", name="Viewing: Before").click()
        wait_until(t0 + 16.5)

        page.get_by_role("button", name="Save as recipe", exact=True).click()
        page.get_by_role("dialog", name="Save as recipe").wait_for()
        wait_until(t0 + 18.4)
        page.get_by_role("button", name="Close recipe dialog").click()

        page.get_by_role("button", name="Export").click()
        page.get_by_role("dialog", name="Export cleaned file").wait_for()
        wait_until(t0 + 20.4)

        video_path = Path(page.video.path())
        ctx.close()
        browser.close()
        return video_path


def build_outputs(raw_webm: Path, work_dir: Path) -> None:
    DOCS.mkdir(parents=True, exist_ok=True)
    cap1 = work_dir / "cap1.png"
    cap2 = work_dir / "cap2.png"
    cap3 = work_dir / "cap3.png"
    render_caption_png(cap1, "PROBLEM", "Messy CSVs with duplicates, mixed dates, formulas & exposed PII")
    render_caption_png(cap2, "TIDELINT", "Preview 5 real diffs and click Apply fix — local Web Worker + API")
    render_caption_png(cap3, "RESULT", "Clean rows, masked PII, reusable curl recipe & formula-safe export")

    # 1. Exact 20s MP4 with 3 timed caption overlays (0-5s, 5-14s, 14-20s)
    fc = (
        "[0:v]trim=0:20,setpts=PTS-STARTPTS,fps=24,scale=1280:720:flags=lanczos[base];"
        "[base][1:v]overlay=0:664:enable='between(t,0,5)'[v1];"
        "[v1][2:v]overlay=0:664:enable='between(t,5,14)'[v2];"
        "[v2][3:v]overlay=0:664:enable='between(t,14,20)'[vout]"
    )
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", str(raw_webm),
            "-i", str(cap1),
            "-i", str(cap2),
            "-i", str(cap3),
            "-filter_complex", fc,
            "-map", "[vout]",
            "-t", "20",
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "24",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            str(MP4_OUT),
        ],
        check=True,
    )

    # 2. Crisp 9s GIF (starts at 5.0s through 14.0s? No: capture highlights 3s problem + 3s fix + 3s result!)
    gif_src = work_dir / "gif_src.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", str(MP4_OUT),
            "-filter_complex",
            "[0:v]trim=1:4,setpts=PTS-STARTPTS[s1];"
            "[0:v]trim=7:10,setpts=PTS-STARTPTS[s2];"
            "[0:v]trim=16.5:19.5,setpts=PTS-STARTPTS[s3];"
            "[s1][s2][s3]concat=n=3:v=1:a=0,fps=10,scale=960:-1:flags=lanczos[out]",
            "-map", "[out]",
            "-c:v", "libx264",
            "-crf", "20",
            "-pix_fmt", "yuv420p",
            str(gif_src),
        ],
        check=True,
    )
    palette = work_dir / "palette.png"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(gif_src), "-vf", "palettegen=max_colors=128:stats_mode=diff", str(palette)],
        check=True,
    )
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", str(gif_src),
            "-i", str(palette),
            "-lavfi", "paletteuse=dither=bayer:bayer_scale=3",
            "-loop", "0",
            str(GIF_OUT),
        ],
        check=True,
    )


def main() -> int:
    work_dir = Path(tempfile.mkdtemp(prefix="tidelint_demo_"))
    try:
        raw = record_raw_video(work_dir)
        build_outputs(raw, work_dir)
        for p in (MP4_OUT, GIF_OUT):
            mb = p.stat().st_size / (1024 * 1024)
            print(f"Wrote {p.relative_to(ROOT)}: {mb:.2f} MB")
            if mb >= 10.0:
                print(f"ERROR: {p.name} exceeds 10 MB!", file=sys.stderr)
                return 1
        return 0
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
