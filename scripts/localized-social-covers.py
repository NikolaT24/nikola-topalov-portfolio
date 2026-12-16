"""Typeset the portfolio's 1200 × 630 sharing cards from the original portrait.

Use Python, Pillow, FontTools with Brotli, the project's npm fonts, and
fonts-noto-core for the Bulgarian italic. Run without arguments for BG and DE,
or pass locale codes (en, bg, de) to render individual cards.
"""
import argparse
from functools import lru_cache
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public" / "media"
FONTS = ROOT / "node_modules"
INK = "#14121e"
PAPER = "#faf7f0"
LILAC = "#baa5ff"
AMBER = "#f3b35f"
WIDTH, HEIGHT = (1200, 630)
LABELS = {
    "en": ("Nikola", "Topalov", "Software Engineering Student", "REST APIs & client applications"),
    "bg": ("Никола", "Топалов", "Студент по софтуерно инженерство", "REST API и клиентски приложения"),
    "de": ("Nikola", "Topalov", "Student der Softwaretechnik", "REST-APIs und Client-Anwendungen"),
}
# Standard ordered dither, used to determine which grid cells show the photo
# along its left edge. The portrait itself remains the original full-colour image.
BAYER = (
    (0, 8, 2, 10),
    (12, 4, 14, 6),
    (3, 11, 1, 9),
    (15, 7, 13, 5),
)


@lru_cache(maxsize=None)
def face(name, size, weight=400, subset="latin"):
    if name == "cyrillic-italic":
        return ImageFont.truetype("NotoSerif-Italic.ttf", size)
    if name == "inter":
        directory = FONTS / "@fontsource-variable" / "inter" / "files"
        file = directory / f"inter-{subset}-wght-normal.woff2"
    else:
        directory = FONTS / "@fontsource" / "instrument-serif" / "files"
        file = directory / "instrument-serif-latin-400-italic.woff2"
    with TTFont(file) as original:
        font = instantiateVariableFont(original, {"wght": weight}) if "fvar" in original else original
        font.flavor = None
        buffer = BytesIO()
        font.save(buffer)
    buffer.seek(0)
    return ImageFont.truetype(buffer, size)


def lettering(draw, words, x, baseline, size, weight, tracking, color, italic=False):
    """Use the embedded Cyrillic subset, even for captions mixing both scripts."""
    for letter in words:
        cyrillic = "\u0400" <= letter <= "\u052f"
        name = "inter"
        if italic:
            name = "cyrillic-italic" if cyrillic else "instrument"
        font = face(name, size, weight, "cyrillic" if cyrillic else "latin")
        draw.text((x, baseline), letter, font=font, anchor="ls", fill=color, language="bg" if cyrillic else None)
        x += font.getlength(letter) + tracking


def portrait_plate(image):
    start = 665
    width = WIDTH - start
    with Image.open(MEDIA / "portrait-print-820.webp") as source:
        target_height = round(source.height * width / source.width)
        portrait = source.convert("RGB").resize((width, target_height), Image.Resampling.LANCZOS)
    mask = Image.new("L", (width, HEIGHT), 255)
    stencil = ImageDraw.Draw(mask)
    cell = 8
    for row in range((HEIGHT + cell - 1) // cell):
        for col in range(13):
            density = (col - 0.25) / 12
            if (BAYER[row % 4][col % 4] + 0.5) / 16 >= density:
                left, top = col * cell, row * cell
                stencil.rectangle((left, top, left + cell - 1, top + cell - 1), fill=0)
    image.paste(portrait.crop((0, 0, width, HEIGHT)), (start, 0), mask)


def monogram(image):
    # The same NT monogram as the site's header, supersampled for small displays.
    points = [
        (1, 29), (1, 3), (6.3, 3), (19.6, 20.4), (19.6, 3), (41, 3),
        (41, 8.3), (33.1, 8.3), (33.1, 29), (27.3, 29), (27.3, 8.3),
        (24.9, 8.3), (24.9, 29), (19.7, 29), (6.6, 11.6), (6.6, 29),
    ]
    sample = Image.new("RGBA", (168, 128))
    outline = [(round(x * 4), round(y * 4)) for x, y in points]
    ImageDraw.Draw(sample).polygon(outline, fill=AMBER)
    mark = sample.resize((44, 34), Image.Resampling.LANCZOS)
    image.paste(mark, (65, 62), mark)


def render(locale):
    given, family, role, specialty = LABELS[locale]
    image = Image.new("RGB", (WIDTH, HEIGHT), INK)
    portrait_plate(image)
    monogram(image)
    draw = ImageDraw.Draw(image)
    lettering(draw, role, 128, 87, 25, 490, -0.5, PAPER)
    lettering(draw, given, 58, 300, 158 if locale != "bg" else 140, 600, -7, PAPER)
    lettering(draw, family, 59, 443, 182 if locale != "bg" else 144, 400, -5, LILAC, italic=True)
    draw.line((65, 509, 611, 509), fill="#51485f", width=1)
    draw.line((65, 509, 105, 509), fill=AMBER, width=3)
    lettering(draw, specialty, 65, 561, 32, 500, -0.8, PAPER)
    suffix = "" if locale == "en" else "-" + locale
    image.save(MEDIA / f"social-cover{suffix}.jpg", quality=89, optimize=True, progressive=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("locales", nargs="*", metavar="{en,bg,de}")
    codes = parser.parse_args().locales or ["bg", "de"]
    for locale in codes:
        if locale not in LABELS:
            parser.error(f"unknown locale: {locale}")
        render(locale)
