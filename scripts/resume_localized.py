"""Generate the one-page German vector résumé with its website translations.

Run after npm ci with Python, ReportLab, FontTools and Brotli:
    python -B scripts/resume_localized.py
The default fonts match the English résumé. Pass --fonts to use a Noto core directory instead.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

from resume import (
    BOLD, SANS, SERIF, BLUE, BODY, INK, MUTED, A4, PAGE_HEIGHT, MARGIN, RIGHT,
    RAIL_START, MAIN_END, ROOT, POSITIONS, PDF_REVISION,
    background, header, line, load_fonts as load_portfolio_fonts, measure, paragraph,
    project_list, text,
)

PRINT_COPY = {
    "de": {
        "editorial": "Ich schreibe Mathematikartikel und begutachte eingereichte Beiträge.",
        "subject": "Verteilte Systeme, Informationssuche und maschinelles Lernen",
    },
}


def load_fonts(directory: Path) -> None:
    for name, file in [(SANS, "NotoSans-Regular.ttf"), (BOLD, "NotoSans-Bold.ttf"), (SERIF, "NotoSerif-Regular.ttf")]:
        pdfmetrics.registerFont(TTFont(name, directory / file))


def section_title(c, x, y, title, end, size):
    title_end = text(c, x, y, title, SERIF, size)
    if title_end + 14 < end:
        line(c, title_end + 9, end, y - 4.5)
    return y + 22


def primary_column(c, copy, language):
    width = MAIN_END - MARGIN
    y = section_title(c, MARGIN, 188, copy["Selected projects"], MAIN_END, 22)
    y = project_list(c, y, language)
    y = section_title(c, MARGIN, y + 8, copy["Experience"], MAIN_END, 22)
    for job in POSITIONS:
        details = f"{job['role']} · {job['dates']}"
        role, dates = copy[details].rsplit(" · ", 1)
        if dates != job["dates"]:
            raise ValueError(f"Translated dates differ for {job['employer']}")
        title_end = text(c, MARGIN, y, copy[job["employer"]], BOLD, 11.6)
        date_start = MAIN_END - measure(dates, SANS, 9.1)
        assert title_end + 6 < date_start
        text(c, date_start, y, dates, SANS, 9.1, MUTED)
        y = paragraph(c, MARGIN, y + 14, role, width, face=BOLD, size=9.3,
                      leading=12.3, color=BLUE)
        y = paragraph(c, MARGIN, y + 15, copy[job["description"]], width,
                      size=9.75, leading=13) + 22
    if y - 22 > PAGE_HEIGHT - 32:
        raise ValueError(f"{language}: main column exceeds page at {y-22:.1f} pt")


def side_column(c, copy, language):
    x, end = RAIL_START + 13, RIGHT - 13
    width = end - x

    def heading(y, value):
        title = copy[value]
        size = min(19.5, 19.5 * (width - 3) / measure(title, SERIF, 19.5))
        text(c, x, y, title, SERIF, size)
        line(c, x, end, y + 7)
        return y + 25

    def write(y, value, *, size=9.5, face=SANS, color=BODY):
        return paragraph(c, x, y, copy.get(value, value), width,
                         size=size, leading=13, face=face, color=color)

    y = heading(188, "Education")
    y = write(y, "2022–present", face=BOLD, size=9.1, color=BLUE)
    y = write(y + 17, "BSc in Software Engineering", face=BOLD, size=10.6)
    y = write(y + 17, "Sofia University “St. Kliment Ohridski”")
    y = write(y + 16, "Faculty of Mathematics and Informatics", size=9.2, color=MUTED)

    y = heading(y + 27, "Technical skills")
    for label, detail in [("Programming", "Python, TypeScript, Java, C++, SQL"),
                          ("Machine learning & data", "scikit-learn, pandas, SQLite, PostgreSQL"),
                          ("APIs & tools", "Docker, Kubernetes, Linux, REST, Git, GitHub Actions")]:
        y = write(y, label, face=BOLD, size=9.1, color=BLUE)
        y = write(y + 15, detail) + 19

    y = heading(y + 10, "Languages")
    for label, level in [("English", "C1"), ("German", "C1"), ("French", "B2"),
                         ("Russian", "B1"), ("Spanish", "B1"), ("Bulgarian", copy["Native"])]:
        label_end = text(c, x, y, copy[label], size=9.6)
        value_start = end - measure(level, BOLD, 9.2)
        assert label_end + 4 < value_start
        text(c, value_start, y, level, BOLD, 9.2, BLUE)
        y += 15

    y = heading(y + 12, "Academic work")
    y = write(y, "Editorial Board Member", face=BOLD)
    y = write(y + 15, "Mathematics Plus")
    y = write(y + 15, PRINT_COPY[language]["editorial"], size=9.25)
    y = write(y + 17, "Medalist", face=BOLD)
    y = write(y + 15, "Bulgarian National Mathematical Olympiad", size=9.2)
    if y > PAGE_HEIGHT - 41:
        raise ValueError(f"{language}: sidebar exceeds safe area at {y:.1f} pt")


def make_resume(target, language, copy):
    c = Canvas(str(target), pagesize=A4, pageCompression=1, invariant=1,
               initialFontName=SANS, lang=language)
    c.setTitle(copy["Résumé — Nikola Topalov"])
    c.setAuthor(copy["Nikola Topalov"])
    c.setCreator(copy["Nikola Topalov"])
    c.setSubject(PRINT_COPY[language]["subject"])
    c.setDateFormatter(lambda *_: f"D:{PDF_REVISION}000000Z")
    background(c)
    header(c, language, copy)
    primary_column(c, copy, language)
    side_column(c, copy, language)
    c.showPage()
    c.save()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fonts", type=Path, help="Optional directory containing the Noto core fonts")
    args = parser.parse_args()
    if args.fonts:
        load_fonts(args.fonts)
    else:
        load_portfolio_fonts()
    translations = json.loads((ROOT / "i18n/resume.json").read_text(encoding="utf-8"))
    dictionary = {row[0]: row[2] for row in translations}
    make_resume(ROOT / "public/downloads/Nikola-Topalov-Resume-de.pdf", "de", dictionary)
