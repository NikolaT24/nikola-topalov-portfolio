"""Generate the Paper Trail link preview with the project's installed web fonts.

Run after npm ci with Python, Pillow, FontTools and Brotli installed.
"""
from functools import lru_cache
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "node_modules"
OUTPUT = ROOT / "public/media/paper-trail-share.png"
PAPER, PLUM, LILAC = "#F5EFF1", "#211B2C", "#DAC5F5"
INK, RULE, MUTED, VIOLET = "#302739", "#C6B9CB", "#756B7A", "#7855A0"
SCALE = 2


@lru_cache(maxsize=None)
def face(name, size, weight=400):
    files = {
        "sans": "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
        "italic": "@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
        "mono": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
    }
    with TTFont(FONTS / files[name]) as original:
        font = instantiateVariableFont(original, {"wght": weight}) if "fvar" in original else original
        font.flavor = None
        buffer = BytesIO()
        font.save(buffer)
    buffer.seek(0)
    return ImageFont.truetype(buffer, size * SCALE)


def render():
    image = Image.new("RGB", (1200 * SCALE, 630 * SCALE), PLUM)
    draw = ImageDraw.Draw(image)

    def xy(*coords):
        return tuple(round(value * SCALE) for value in coords)

    def line(x1, y1, x2, y2, color, width=1):
        draw.line(xy(x1, y1, x2, y2), fill=color, width=width * SCALE)

    def text(x, baseline, value, family, size, color, weight=400):
        draw.text(xy(x, baseline), value, font=face(family, size, weight), fill=color, anchor="ls")

    # The left column uses the same sans/italic pairing as the project page.
    text(70, 90, "nikolatopalov.com", "mono", 22, LILAC)
    text(61, 261, "Paper", "sans", 150, PAPER, 570)
    text(66, 435, "Trail", "italic", 186, LILAC)
    line(70, 505, 526, 505, "#6D6078")
    text(68, 553, "Hybrid evidence retrieval", "sans", 33, PAPER, 490)

    # A continuous receipt splits into two document snapshots at the perforation.
    left, top, right, bottom = 606, 62, 1130, 568
    draw.polygon([xy(left, top), xy(right - 33, top), xy(right, top + 33),
                  xy(right, bottom), xy(left, bottom)], fill=PAPER)
    draw.polygon([xy(right - 33, top), xy(right, top + 33), xy(right - 33, top + 33)], fill="#D6C9DA")
    text(643, 111, "PO-1042", "mono", 20, MUTED)
    line(644, 128, 1092, 128, RULE)

    def reading(document, y, count, label):
        text(643, y, document, "mono", 19, MUTED)
        text(637, y + 74, str(count), "sans", 88, INK, 610)
        text(761, y + 71, label, "sans", 46, INK, 480)
        # One mark per unit with identical positions on each document.
        for index in range(14):
            x = 644 + index * 32
            bounds = xy(x, y + 96, x + 23, y + 121)
            if index < count:
                color = VIOLET if index >= 12 else INK
                draw.rectangle(bounds, fill=color)
            else:
                draw.rectangle(bounds, outline=RULE, width=2 * SCALE)

    reading("INV-204", 169, 14, "billed")
    split = 326
    for x in range(left + 15, right - 12, 12):
        line(x, split, x + 5, split, "#9B8EA2")
    for x in (left, right):
        draw.ellipse(xy(x - 12, split - 12, x + 12, split + 12), fill=PLUM)
    reading("GR-118", 382, 12, "received")
    image.resize((1200, 630), Image.Resampling.LANCZOS).save(OUTPUT, optimize=True)


if __name__ == "__main__":
    render()
