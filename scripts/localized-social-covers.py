"""Export the portfolio's bundled web fonts for the sharing-card renderer.

Usage: python3 -B scripts/localized-social-covers.py [en] [de]
Requires FontTools with Brotli and the optional npm card renderer.
"""
import argparse
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]


def export_fonts(directory):
    fonts = ROOT / "node_modules"
    inter = fonts / "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"
    italic = fonts / "@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2"
    for alias, source, weight in [("Name", inter, 585), ("Caption", inter, 480), ("Surname", italic, None)]:
        with TTFont(source, recalcTimestamp=False) as font:
            if weight:
                instantiateVariableFont(font, {"wght": weight}, inplace=True)
            font.flavor = None
            font.save(directory / (alias + ".ttf"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("languages", nargs="*", metavar="en|de")
    languages = parser.parse_args().languages or ["en", "de"]
    if not set(languages) <= {"en", "de"}:
        parser.error("Choose en or de")
    with TemporaryDirectory() as directory:
        export_fonts(Path(directory))
        subprocess.run(["node", "scripts/social-card.mjs", "--fonts", directory, *languages],
                       cwd=ROOT, check=True)
