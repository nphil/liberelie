"""Deterministic Pillow renderer for the Liberelie Home Assistant brand kit.

Writes the eight PNGs Home Assistant serves from custom_components/liberelie/brand/:
    icon.png        256x256      dark_icon.png        256x256
    icon@2x.png     512x512      dark_icon@2x.png     512x512
    logo.png        864x256      dark_logo.png        864x256
    logo@2x.png     1728x512     dark_logo@2x.png     1728x512

Mark: Minimalist architectural front-load drum ring with signature warm amber
handle arc (1:30) and two subtle local-LAN radio wave arcs radiating from the
drum center. Distinct, original mark (no vendor trademarked wordmarks).
"""

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = REPO_ROOT / "custom_components" / "liberelie" / "brand"
SS = 4

FONT_CANDIDATES = (
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
)

PALETTES = {
    "light": {
        "plate": (17, 24, 39),        # Deep slate navy
        "ring": (241, 245, 249),      # Crisp Lotus White ring
        "inner": (30, 41, 59),        # Subtle inner cavity
        "accent": (232, 119, 34),     # Signature warm amber
        "wave": (56, 189, 248),       # Clean local-LAN sky cyan
        "text": (17, 24, 39),
        "word": (232, 119, 34),
    },
    "dark": {
        "plate": (241, 245, 249),     # Lotus White plate for dark HA header
        "ring": (17, 24, 39),         # Deep slate ring
        "inner": (226, 232, 240),
        "accent": (232, 119, 34),
        "wave": (2, 132, 199),
        "text": (241, 245, 249),
        "word": (245, 158, 11),
    },
}


def load_font(size: int) -> ImageFont.FreeTypeFont:
    for path in FONT_CANDIDATES:
        if Path(path).is_file():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size=size)


def _rounded_arc(d: ImageDraw.ImageDraw, cx: float, cy: float, radius: float,
                 start_deg: float, end_deg: float, width: float, fill) -> None:
    outer = radius + width / 2
    box = (cx - outer, cy - outer, cx + outer, cy + outer)
    d.arc(box, start_deg, end_deg, fill=fill, width=round(width))
    for ang in (start_deg, end_deg):
        rad = math.radians(ang)
        ex = cx + radius * math.cos(rad)
        ey = cy + radius * math.sin(rad)
        d.ellipse((ex - width / 2, ey - width / 2, ex + width / 2, ey + width / 2), fill=fill)


def _draw_mark(d: ImageDraw.ImageDraw, ox: float, oy: float, k: float, pal: dict) -> None:
    cx = ox + 128 * k
    cy = oy + 132 * k

    # Subtle appliance cabinet frame silhouette inside plate
    d.rounded_rectangle(
        (ox + 44 * k, oy + 36 * k, ox + 212 * k, oy + 220 * k),
        radius=20 * k,
        outline=pal["ring"],
        width=round(7 * k),
    )

    # Top panel bar hint (left dot + DirectSensor pill)
    d.rounded_rectangle(
        (ox + 106 * k, oy + 49 * k, ox + 150 * k, oy + 61 * k),
        radius=5 * k,
        fill=pal["ring"],
    )
    d.ellipse((ox + 172 * k, oy + 48 * k, ox + 186 * k, oy + 62 * k), fill=pal["accent"])

    # Sculpted circular drum door ring
    r_outer = 58 * k
    d.ellipse(
        (cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer),
        fill=pal["inner"],
        outline=pal["ring"],
        width=round(13 * k),
    )

    # Signature warm amber door tab arc at 1:30 o'clock (-62° to -24°), flush on drum ring
    _rounded_arc(d, cx, cy, (58 - 6.5) * k, -64, -22, 13 * k, pal["accent"])

    # Local-LAN pulse center dot + twin open wave arcs inside the drum
    dot_r = 7.5 * k
    d.ellipse((cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r), fill=pal["wave"])
    for rad in (21 * k, 34 * k):
        _rounded_arc(d, cx, cy, rad, -142, -38, 6.5 * k, pal["wave"])
        _rounded_arc(d, cx, cy, rad, 38, 142, 6.5 * k, pal["wave"])


def render_icon(size: int, variant: str) -> Image.Image:
    pal = PALETTES[variant]
    big = size * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, big - 1, big - 1), radius=56 * big / 256, fill=pal["plate"])
    _draw_mark(d, 0, 0, big / 256, pal)
    return img.resize((size, size), Image.LANCZOS)


def render_logo(height: int, variant: str) -> Image.Image:
    pal = PALETTES[variant]
    width = round(height * 864 / 256)
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    img.alpha_composite(render_icon(height, variant), (0, 0))
    big = Image.new("RGBA", (width * SS, height * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    font = load_font(round(height * SS * 0.42))
    x = height * SS * 1.12
    box = d.textbbox((0, 0), "Liberelie", font=font)
    y = (height * SS - (box[3] - box[1])) / 2 - box[1]
    d.text((x, y), "Libere", font=font, fill=pal["text"])
    x2 = x + d.textlength("Libere", font=font)
    d.text((x2, y), "lie", font=font, fill=pal["word"])
    img.alpha_composite(big.resize((width, height), Image.LANCZOS))
    return img


def main() -> None:
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    for variant, prefix in (("light", ""), ("dark", "dark_")):
        for scale, suffix in ((1, ""), (2, "@2x")):
            render_icon(256 * scale, variant).save(BRAND_DIR / f"{prefix}icon{suffix}.png", optimize=True)
            render_logo(256 * scale, variant).save(BRAND_DIR / f"{prefix}logo{suffix}.png", optimize=True)
    print("Rendered 8 brand PNGs to", BRAND_DIR)


if __name__ == "__main__":
    main()
