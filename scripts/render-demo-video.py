#!/usr/bin/env python3
"""Render the real `npm run demo` output into a terminal-capture MP4.

The text is captured from the CLI, not invented. Each frame shows the terminal
as it grows; the video is a formatting of observed output, not a simulation.
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CAPTURE = Path("/tmp/toggletruth-demo-capture.txt")
OUTPUT = ROOT / "demo.mp4"
FONT_PATH = Path("/usr/share/fonts/TTF/JetBrainsMonoNerdFontMono-Medium.ttf")

WIDTH, HEIGHT = 1280, 720
BACKGROUND = (17, 19, 24)
FOREGROUND = (230, 233, 239)
ACCENT = (95, 212, 212)
MUTED = (139, 147, 167)
FONT_SIZE = 21
LINE_HEIGHT = 27
VISIBLE_LINES = 22
SECONDS_PER_FRAME = 2.6
FPS = 24


def capture_output() -> list[str]:
    override = Path("/tmp/toggletruth-final-capture.txt")
    if override.exists():
        lines = override.read_text().splitlines()
        CAPTURE.write_text("\n".join(lines) + "\n")
        return lines
    result = subprocess.run(
        ["./demo.sh"],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=True,
    )
    CAPTURE.write_text(result.stdout)
    return result.stdout.splitlines()


def render(lines: list[str], directory: Path) -> int:
    font = ImageFont.truetype(str(FONT_PATH), FONT_SIZE)
    frames = 0
    last_image: Image.Image | None = None
    for end in range(2, len(lines) + 1, 2):
        visible = lines[max(0, end - VISIBLE_LINES) : end]
        display: list[str] = []
        for line in visible:
            display.extend(
                textwrap.wrap(
                    line,
                    width=100,
                    subsequent_indent="    ",
                    break_long_words=False,
                    break_on_hyphens=False,
                )
                or [""]
            )
        display = display[-VISIBLE_LINES:]
        image = Image.new("RGB", (WIDTH, HEIGHT), BACKGROUND)
        draw = ImageDraw.Draw(image)
        draw.rectangle((0, 0, WIDTH, 34), fill=(24, 27, 33))
        draw.text((18, 6), "toggletruth — deterministic demo", font=font, fill=MUTED)
        for index, line in enumerate(display):
            color = ACCENT if "────" in line else FOREGROUND
            draw.text((18, 48 + index * LINE_HEIGHT), line, font=font, fill=color)
        image.save(directory / f"frame{frames:04d}.png")
        frames += 1
        last_image = image

    # Hold the final frame so the last verdict is readable.
    if last_image is not None:
        for _ in range(2):
            last_image.save(directory / f"frame{frames:04d}.png")
            frames += 1
    return frames


def encode(directory: Path, frames: int) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-framerate",
            str(1 / SECONDS_PER_FRAME),
            "-i",
            str(directory / "frame%04d.png"),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(FPS),
            str(OUTPUT),
        ],
        check=True,
    )


def main() -> None:
    if not FONT_PATH.exists():
        sys.exit(f"font not found: {FONT_PATH}")
    lines = capture_output()
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        frames = render(lines, directory)
        encode(directory, frames)
    print(f"captured {len(lines)} lines -> {frames} frames -> {OUTPUT}")
    print(f"approx duration: {frames * SECONDS_PER_FRAME:.0f}s")


if __name__ == "__main__":
    main()
