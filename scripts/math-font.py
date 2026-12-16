"""Rebuild the local OpenType math subset from an installed Latin Modern Math OTF."""
import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
font = TTFont(args.source, recalcTimestamp=False)
options = subset.Options()
options.layout_features = ["*"]
options.name_IDs = ["*"]
subsetter = subset.Subsetter(options=options)
# Include the letters produced by MathML's automatic italic transformation.
glyphs = set(range(32, 127)) | set(range(0x390, 0x3D7))
glyphs.update(range(0x1D434, 0x1D468))
glyphs.update(range(0x1D6E2, 0x1D71C))
glyphs.update(map(ord, "−∼′∑≤≥×→∞∈ℎ𝔼²³‖∣"))
subsetter.populate(unicodes=glyphs)
subsetter.subset(font)

family = "Portfolio Math"
names = {1: family, 3: "PortfolioMath-Subset-1.959", 4: family,
         6: "PortfolioMath-Regular", 16: family}
for record in font["name"].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
cff = font["CFF "].cff
cff.fontNames[0] = names[6]
cff.topDictIndex[0].FamilyName = family
cff.topDictIndex[0].FullName = family
font.flavor = "woff2"
font.save(root / "public/fonts/portfolio-math.woff2")
