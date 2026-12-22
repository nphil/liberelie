"""Render the Liberelie brand kit from ``tools/brand/icon.svg``.

Writes the eight PNGs Home Assistant serves from
``custom_components/liberelie/brand/``: icon and logo, light and dark theme,
normal and @2x. The icon carries its own dark plate with a light rim, so the
same drawing works on both themes; only the logo's text colour differs.

Needs Chromium (``CHROMIUM`` overrides the binary) and Pillow:

    uv run --with pillow python3 tools/render_brand.py
"""

import os
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = REPO_ROOT / "custom_components" / "liberelie" / "brand"
ICON_SVG = (REPO_ROOT / "tools" / "brand" / "icon.svg").read_text()
SUPERSAMPLE = 2
WORD_COLOURS = {"": "#1b2536", "dark_": "#f1f5f9"}

PAGE = """<!doctype html><meta charset="utf-8"><style>
html,body{{margin:0;background:transparent}}
body{{width:{width}px;height:512px;display:flex;align-items:center;gap:52px}}
svg{{width:512px;height:512px;flex:none}}
b{{font:700 214px "Liberation Sans",Arial,sans-serif;letter-spacing:-7px;color:{colour}}}
i{{font-style:normal;color:#f28a2e}}
</style>{icon}{word}"""


def shoot(html: str, width: int, workdir: Path) -> Image.Image:
    """Screenshot ``html`` at twice the largest size, on a transparent page."""
    page, shot = workdir / "page.html", workdir / "shot.png"
    page.write_text(html)
    subprocess.run(
        [
            os.environ.get("CHROMIUM", "chromium"),
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--hide-scrollbars",
            "--default-background-color=00000000",
            f"--user-data-dir={workdir / 'profile'}",
            f"--force-device-scale-factor={SUPERSAMPLE}",
            f"--window-size={width},512",
            f"--screenshot={shot}",
            page.as_uri(),
        ],
        check=True,
        capture_output=True,
    )
    return Image.open(shot).convert("RGBA").crop((0, 0, width * SUPERSAMPLE, 512 * SUPERSAMPLE))


def save(image: Image.Image, name: str) -> None:
    """Write the normal and @2x files of one image."""
    for height, suffix in ((256, ""), (512, "@2x")):
        size = (round(image.width * height / image.height), height)
        image.resize(size, Image.LANCZOS).save(BRAND_DIR / f"{name}{suffix}.png", optimize=True)


def main() -> None:
    """Render every file."""
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        icon = shoot(PAGE.format(width=512, colour="", icon=ICON_SVG, word=""), 512, Path(tmp))
        for prefix, colour in WORD_COLOURS.items():
            save(icon, f"{prefix}icon")
            word = "<b>Libere<i>lie</i></b>"
            logo = shoot(PAGE.format(width=1500, colour=colour, icon=ICON_SVG, word=word), 1500, Path(tmp))
            save(logo.crop((0, 0, logo.getbbox()[2], logo.height)), f"{prefix}logo")
    print("Rendered 8 brand PNGs to", BRAND_DIR)


if __name__ == "__main__":
    main()
