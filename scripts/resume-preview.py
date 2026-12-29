"""Generate same-page vector previews after updating either one-page PDF.

Requires PyMuPDF. The portfolio build verifies that the PDF fingerprints
match these previews. No browser PDF plug-in or client renderer is needed.
"""
from pathlib import Path
from hashlib import sha256
import json
import re
import fitz


def group_lines(markup):
    """Reuse the transform and ink of each text run, keeping the vector outlines."""
    glyph = re.compile(
        r'<use xlink:href="(#[\w]+)" transform="matrix\(([.\d]+),0,0,-\2,([.\d]+),([.\d]+)\)" fill="(#[a-f0-9]+)"/>'
    )
    lines = []
    previous = None
    for line in markup.splitlines():
        match = glyph.fullmatch(line)
        group = (match[2], match[4], match[5]) if match else None
        if group != previous:
            if previous:
                lines.append("</g>")
            if group:
                size, base, color = group
                lines.append(f'<g transform="translate(0 {base}) scale({size} -{size})" fill="{color}">')
            previous = group
        if match:
            # Offsets are measured in em and accurate to better than 0.003 pt.
            offset = round(float(match[3]) / float(match[2]), 4)
            lines.append(f'<use xlink:href="{match[1]}" x="{offset}"/>')
        else:
            lines.append(line)
    return "\n".join(lines) + "\n"


root = Path(__file__).resolve().parents[1] / "public"
links = {}
for lang in ("en", "de"):
    suffix = "" if lang == "en" else "-de"
    pdf = (root / "downloads" / f"Nikola-Topalov-Resume{suffix}.pdf").read_bytes()
    with fitz.open(stream=pdf, filetype="pdf") as doc:
        assert len(doc) == 1
        page = doc[0]
        markup = page.get_svg_image(text_as_path=True)
        # Preserve the PDF's link rectangles at any screen size or zoom level.
        links[lang] = []
        width, height = page.rect.width, page.rect.height
        annotations = page.get_links()
        arrows = [d["rect"] for d in page.get_drawings()
                  if d["type"] == "s" and 3 < d["rect"].width < 5
                  and 3 < d["rect"].height < 5]
        assert len(arrows) == 8
        assert len(annotations) == 14
        for index, item in enumerate(annotations):
            box = item["from"]
            uri = item["uri"]
            assert page.rect.contains(box) and not box.is_empty
            assert not any(box.intersects(a["from"]) for a in annotations[:index])
            if ("/work/" in uri or "/accentmirror/" in uri) and "#reference-check" not in uri:
                # The arrow and its tip must belong to the same link as the title.
                assert sum(box.contains(r + (-1, -1, 1, 1)) for r in arrows) == 1, uri
            assert uri.startswith(("https://", "mailto:", "tel:"))
            label = page.get_text(clip=box + (-0.5, -1, 0.5, 1)).strip()
            assert label
            coords = (box.x0/width, box.y0/height, box.width/width, box.height/height)
            links[lang].append([uri, label, *[round(x*100, 4) for x in coords]])
    # Each glyph uses its own transform. Four fractional digits in the
    # outline are accurate to well under 0.01 pt even on the large heading.
    markup = re.sub(r' data-text="[^"]*"', '', markup)
    markup = re.sub(r'\.\d{5,}', lambda m: m[0][:5], markup)
    markup = group_lines(markup.replace('font_', 'g'))
    content = f'<!-- pdf-sha256 {sha256(pdf).hexdigest()} -->\n' + markup
    (root / "media" / f"resume-{lang}.svg").write_text(content, encoding="utf-8")

Path(__file__).with_name("resume-links.json").write_text(
    json.dumps(links, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
)
