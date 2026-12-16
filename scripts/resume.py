"""Generate the one-page portfolio résumé after npm ci.

Requires Python 3, ReportLab 4, FontTools and Brotli.
Usage: python scripts/resume.py public/downloads/Nikola-Topalov-Resume.pdf
"""
from __future__ import annotations

import argparse
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont as FontSource
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas


ROOT = Path(__file__).resolve().parents[1]
PDF_REVISION = "20261215"
PORTFOLIO = "https://nikolatopalov.com"
GITHUB = "https://github.com/NikolaT24"
LINKEDIN = "https://www.linkedin.com/in/nikola-topalov/"
EMAIL = "nikolatopalov10@gmail.com"
PHONE = "+359 889 988 366"
PAGE_WIDTH, PAGE_HEIGHT = A4
MARGIN, MAIN_END, RAIL_START = 37, 376, 397
RIGHT = PAGE_WIDTH - MARGIN
INK = HexColor("#282131")
BODY = HexColor("#332e3b")
MUTED = HexColor("#5b5264")
BLUE = HexColor("#5a3d70")
RULE = HexColor("#d6cdd9")
RAIL = HexColor("#f2edf3")
SANS, BOLD, SERIF = "Inter Text", "Inter Semibold", "Instrument Serif"


def load_fonts() -> None:
    modules = ROOT / "node_modules"
    inter = modules / "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"
    serif = modules / "@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2"
    for name, file, weight in [(SANS, inter, 400), (BOLD, inter, 620), (SERIF, serif, None)]:
        with FontSource(file, recalcTimestamp=False) as font:
            if weight:
                instantiateVariableFont(font, {"wght": weight}, inplace=True)
                # Give each static weight a distinct PostScript name for embedding.
                font["name"].setName("Inter-Resume-" + str(weight), 6, 3, 1, 0x409)
                font["name"].setName("Inter-Resume-" + str(weight), 6, 1, 0, 0)
            font.flavor = None
            buffer = BytesIO()
            font.save(buffer)
            buffer.seek(0)
            pdfmetrics.registerFont(TTFont(name, buffer))


def measure(value: str, face: str, size: float) -> float:
    return pdfmetrics.stringWidth(value, face, size)


def line(c: Canvas, x1: float, x2: float, top: float, color=RULE, weight=0.55) -> None:
    c.setStrokeColor(color)
    c.setLineWidth(weight)
    c.line(x1, PAGE_HEIGHT - top, x2, PAGE_HEIGHT - top)


def text(c: Canvas, x: float, top: float, value: str, face=SANS, size=10.4,
         color=INK, href: str = "") -> float:
    y = PAGE_HEIGHT - top
    run = c.beginText(x, y)
    run.setFont(face, size)
    run.setFillColor(color)
    run.textOut(value)
    c.drawText(run)
    end = x + measure(value, face, size)
    if href:
        c.linkURL(href, (x, y - 3.2, end, y + size), relative=0, thickness=0)
    return end


def paragraph(c: Canvas, x: float, top: float, value: str, width: float, *,
              size=10.3, leading=14.1, face=SANS, color=BODY) -> float:
    words = []
    for word in value.split():
        trial = " ".join([*words, word])
        if words and measure(trial, face, size) > width:
            text(c, x, top, " ".join(words), face, size, color)
            top += leading
            words = []
        words.append(word)
    if words:
        text(c, x, top, " ".join(words), face, size, color)
    return top


def section(c: Canvas, x: float, top: float, title: str, end: float) -> float:
    last = text(c, x, top, title, SERIF, 23.5)
    line(c, last + 12, end, top - 4.5)
    return top + 23


def project_link(c: Canvas, top: float, title: str, url: str, size=12.35) -> None:
    end = text(c, MARGIN, top, title, BOLD, size, BLUE)
    baseline = PAGE_HEIGHT - top
    x, y = end + 4, baseline + 4
    c.setStrokeColor(BLUE)
    c.setLineWidth(0.7)
    c.line(x, y, x + 3.8, y + 3.8)
    c.line(x + 0.6, y + 3.8, x + 3.8, y + 3.8)
    c.line(x + 3.8, y + 0.6, x + 3.8, y + 3.8)
    # One annotation covers the full label, the gap and the arrow tip.
    c.linkURL(url, (MARGIN - 2, baseline - 3.8, x + 7, baseline + size + 1),
              relative=0, thickness=0)


def project(c: Canvas, top: float, title: str, tools: str, summary: str, repo: str) -> float:
    project_link(c, top, title, repo)
    text(c, MARGIN, top + 14.5, tools, SANS, 9.7, MUTED)
    last = paragraph(c, MARGIN, top + 31.0, summary, MAIN_END - MARGIN)
    return last + 21


def experience(c: Canvas, top: float, employer: str, role: str, date: str, detail: str) -> float:
    end = text(c, MARGIN, top, employer, BOLD, 12.35)
    date_x = MAIN_END - measure(date, SANS, 9.3)
    if end + 6 > date_x:
        raise ValueError(f"Employer and date overlap: {employer}")
    text(c, date_x, top, date, SANS, 9.3, MUTED)
    text(c, MARGIN, top + 14.3, role, BOLD, 9.5, BLUE)
    last = paragraph(c, MARGIN, top + 30.3, detail, MAIN_END - MARGIN)
    return last + 26


def header(c: Canvas) -> None:
    line(c, MARGIN, RIGHT, 33, color=INK, weight=0.85)
    line(c, MARGIN, MARGIN + 38, 33, color=BLUE, weight=2.9)
    text(c, MARGIN - 1, 91, "Nikola Topalov", SERIF, 55)
    text(c, MARGIN, 121, "Software Engineering Student", BOLD, 14.7)
    text(c, MARGIN, 139.5, "Document retrieval, machine learning and REST APIs", SANS, 10.1, MUTED)
    x = RAIL_START + 12
    text(c, x, 63, "Sofia, Bulgaria", BOLD, 10.6)
    text(c, x, 84, EMAIL, SANS, 9.8, BLUE, href="mailto:" + EMAIL)
    text(c, x, 100, PHONE, SANS, 9.8, BLUE, href="tel:" + PHONE.replace(" ", ""))
    text(c, x, 116, "github.com/NikolaT24", SANS, 9.8, BLUE, href=GITHUB)
    text(c, x, 132, "LinkedIn · Nikola Topalov", SANS, 9.8, BLUE, href=LINKEDIN)
    text(c, x, 148, "nikolatopalov.com", BOLD, 9.8, BLUE, href=PORTFOLIO + "/")


def background(c: Canvas) -> None:
    rail_top, rail_bottom = 165, PAGE_HEIGHT - 34
    c.setFillColor(RAIL)
    c.rect(RAIL_START, PAGE_HEIGHT - rail_bottom, RIGHT - RAIL_START,
           rail_bottom - rail_top, fill=1, stroke=0)


def sidebar(c: Canvas) -> None:
    x, end = RAIL_START + 13, RIGHT - 13
    width = end - x

    def heading(top: float, value: str) -> None:
        text(c, x, top, value, SERIF, 21)
        line(c, x, end, top + 9)

    def label(top: float, value: str) -> None:
        text(c, x, top, value, BOLD, 9.65, BLUE)

    heading(193, "Education")
    label(218, "2022–present")
    paragraph(c, x, 235, "BSc in Software Engineering", width, face=BOLD, size=11.2, leading=15)
    paragraph(c, x, 268, "Sofia University “St. Kliment Ohridski”", width, size=10.1, leading=14)
    paragraph(c, x, 300, "Faculty of Mathematics and Informatics", width, size=9.6, leading=13, color=MUTED)

    heading(339, "Technical skills")
    label(363, "Programming")
    paragraph(c, x, 379, "Python, TypeScript, Java, C++, SQL", width, size=10.15)
    label(413, "Machine learning & data")
    paragraph(c, x, 429, "scikit-learn, pandas, SQLite, PostgreSQL", width, size=10.15)
    label(460, "APIs & tools")
    paragraph(c, x, 476, "REST, Git, Maven, JUnit, Linux/UNIX, GitHub Actions", width, size=10.15)

    heading(521, "Languages")
    for number, (name, level) in enumerate([
        ("English", "C1"), ("German", "C1"), ("French", "B2"),
        ("Russian", "B1"), ("Spanish", "B1"), ("Bulgarian", "Native"),
    ]):
        y = 545 + 14.5 * number
        text(c, x, y, name, SANS, 10.3)
        text(c, end - measure(level, BOLD, 10), y, level, BOLD, 10, BLUE)

    heading(650, "Academic work")
    text(c, x, 676, "Editorial Board Member", BOLD, 10.65)
    text(c, x, 691, "Mathematics Plus", SANS, 10.4, BODY)
    last = paragraph(c, x, 707, "I write on a range of math topics, collaborate with PhD colleagues, and edit and review submissions.",
                     width, size=9.6, leading=12.4)
    text(c, x, last + 19, "Medalist", BOLD, 10.65)
    bottom = paragraph(c, x, last + 35, "Bulgarian National Mathematical Olympiad", width, size=10.05, leading=13.5)
    if bottom > PAGE_HEIGHT - 41:
        raise ValueError(f"Résumé sidebar exceeds safe page area at {bottom:.1f} pt")


def reference_check_link(c: Canvas, top: float, language: str) -> None:
    label = {
        "en": "Compare Peppol rules",
        "bg": "Сравнение на правилата на Peppol",
        "de": "Peppol-Regeln vergleichen",
    }[language]
    prefix = "" if language == "en" else "/" + language
    url = PORTFOLIO + prefix + "/work/paper-trail/#reference-check"
    x = MAIN_END - measure(label, SANS, 9.5)
    text(c, x, top, label, SANS, 9.5, BLUE, href=url)
    line(c, x, MAIN_END, top + 2.4, BLUE, 0.45)


def main_column(c: Canvas) -> None:
    top = section(c, MARGIN, 190, "Selected projects", MAIN_END)
    reference_check_link(c, top, "en")
    top = project(c, top, "Paper Trail", "TypeScript · Python · SQLite · RAG prototype",
                  "Indexed 18,760 tender descriptions from UK Contracts Finder. On 7,665 held-out titles, reranking BM25 results with gradient boosting increased correct first matches from 4,679 to 4,786.",
                  PORTFOLIO + "/work/paper-trail/")
    top = project(c, top, "Procurement Workbench", "TypeScript · REST · Java Swing",
                  "In a SQLite test, retrying after a timeout created two orders of 12 units each. Reusing the idempotency key prevented the duplicate.",
                  PORTFOLIO + "/work/procurement-workbench/#lost-reply")
    top = project(c, top, "Data Mining Suite", "Python · scikit-learn · UCI Online Retail",
                  "Tested 30-day repeat purchase predictions on 2,559 customers. Gradient boosting scored 0.705 ROC AUC. Ranking by frequency found 396 repeat buyers in the top 511 versus 375 for boosting.",
                  PORTFOLIO + "/work/data-mining/#case-evidence")
    top = project(c, top, "Eventy", "C++23 · Seat reservations",
                  "In a local test, sorting once cut median validation time for 4,096 seats from 21.91 ms to 0.232 ms. In a separate check, both versions matched an independent seat map on all 2,000 batches.",
                  PORTFOLIO + "/work/eventy/#performance")
    top = project(c, top, "Geometry Engine", "Java 17 · Maven · JUnit",
                  "Built a library that computes convex hulls in O(n log n) time and measures their area and perimeter. All 36 JUnit tests pass.",
                  PORTFOLIO + "/work/geometry-engine/#case-evidence")

    top = section(c, MARGIN, top + 11, "Experience", MAIN_END)
    top = experience(c, top, "SAP Labs Bulgaria", "Business Network Intern – Solution Support Associate", "2026–2026",
                     "Became familiar with SAP Joule and worked with cXML documents and Jira during onboarding for SAP Business Network support.")
    top = experience(c, top, "Sofia University", "Geometry Teaching Assistant", "2023–2026",
                     "Taught projective geometry and wrote interactive exercises for students to test constructions and build proofs.")
    bottom = experience(c, top, "Landika Ltd.", "Landscape Architecture & Project Management", "2020–2026",
                        "Coordinated design changes with clients and contractors and incorporated them into 2D and 3D AutoCAD drawings.") - 26
    if bottom > PAGE_HEIGHT - 36:
        raise ValueError(f"Résumé exceeds the safe page area at {bottom:.1f} pt")


def make_resume(target: Path) -> None:
    load_fonts()
    c = Canvas(str(target), pagesize=A4, pageCompression=1, invariant=1,
               initialFontName=SANS, lang="en")
    c.setTitle("Nikola Topalov | Software Engineering Résumé")
    c.setAuthor("Nikola Topalov")
    c.setCreator("Nikola Topalov")
    c.setSubject("Software engineering, document retrieval, machine learning and REST APIs")
    c.setDateFormatter(lambda *_: f"D:{PDF_REVISION}000000Z")
    background(c)
    header(c)
    main_column(c)
    sidebar(c)
    c.showPage()
    c.save()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=Path("Nikola-Topalov-Resume.pdf"))
    make_resume(parser.parse_args().output)
