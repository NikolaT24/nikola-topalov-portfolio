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
    RAIL_START, MAIN_END, ROOT, PDF_REVISION, EMAIL, PHONE, LINKEDIN, GITHUB,
    background, line, load_fonts as load_portfolio_fonts, measure, paragraph,
    project_link, reference_check_link, text,
)

# Print has a different line budget from the web résumé. The project names,
# experience entries, education, technical skills, and levels share the web copy.
PRINT_COPY = {
    "de": {
        "editorial": "Gemeinsam mit promovierten Kollegen verfasse, prüfe und redigiere ich mathematische Beiträge.",
        "subject": "Softwareentwicklung, Dokumentensuche, maschinelles Lernen und REST-APIs",
        "paper-trail": "Ich indexierte 18.760 Beschreibungen aus UK Contracts Finder. Bei 7.665 Testanfragen mit Ausschreibungstiteln erhöhte Gradient Boosting die Zahl korrekter Ersttreffer von 4.679 (BM25) auf 4.786.",
        "procurement-workbench": "Im SQLite-Test entstanden nach einem Timeout zwei Bestellungen zu je 12 Stück. Derselbe Idempotenzschlüssel verhinderte die zweite Bestellung.",
        "data-mining": "Im Test mit 2.559 Kunden erreichte Gradient Boosting für Wiederkäufe in 30 Tagen eine ROC-AUC von 0,705. Unter den ersten 511 nach Kaufhäufigkeit waren 396 Wiederkäufer, beim Modell 375.",
        "eventy": "Einmaliges Sortieren senkte die mediane Prüfzeit für 4.096 Plätze lokal von 21,91 ms auf 0,232 ms. Beide Versionen stimmten in 2.000 separaten Tests mit einem unabhängigen Sitzplan überein.",
        "geometry-engine": "Die Bibliothek berechnet konvexe Hüllen samt Flächeninhalt und Umfang in O(n log n). Alle 36 JUnit-Tests laufen erfolgreich.",
    },
}

PROJECTS = (
    ("Paper Trail", "paper-trail", "TypeScript · Python · SQLite · RAG prototype"),
    ("Procurement Workbench", "procurement-workbench", "TypeScript · REST · Java Swing"),
    ("Data Mining Suite", "data-mining", "Python · scikit-learn · UCI Online Retail"),
    ("Eventy", "eventy", "C++23 · Seat reservations"),
    ("Geometry Engine", "geometry-engine", "Java 17 · Maven · JUnit"),
)

POSITIONS = (
    ("SAP Labs Bulgaria", "Business Network Intern – Solution Support Associate · 2026–2026",
     "Became familiar with SAP Joule and worked with cXML documents and Jira during onboarding for SAP Business Network support."),
    ("Sofia University", "Geometry Teaching Assistant · 2023–2026",
     "Taught projective geometry and wrote interactive exercises for students to test constructions and build proofs."),
    ("Landika Ltd.", "Landscape Architecture & Project Management · 2020–2026",
     "Coordinated design changes with clients and contractors and incorporated them into 2D and 3D AutoCAD drawings."),
)


def load_fonts(directory: Path) -> None:
    for name, file in [(SANS, "NotoSans-Regular.ttf"), (BOLD, "NotoSans-Bold.ttf"), (SERIF, "NotoSerif-Regular.ttf")]:
        pdfmetrics.registerFont(TTFont(name, directory / file))


def top_block(c, copy, language):
    line(c, MARGIN, RIGHT, 33, color=INK, weight=0.85)
    line(c, MARGIN, MARGIN + 38, 33, color=BLUE, weight=2.9)
    text(c, MARGIN - 1, 89, copy["Nikola Topalov"], SERIF, 42)
    text(c, MARGIN, 117, copy["Software Engineering Student"], BOLD, 14)
    paragraph(c, MARGIN, 136, copy["Document retrieval, machine learning and REST APIs"],
              MAIN_END - MARGIN, size=9.6, leading=12, color=MUTED)
    x = RAIL_START + 12
    text(c, x, 63, copy["Sofia, Bulgaria"], BOLD, 10.1)
    links = [
        (EMAIL, f"mailto:{EMAIL}"),
        (PHONE, "tel:" + PHONE.replace(" ", "")),
        ("github.com/NikolaT24", GITHUB),
        ("LinkedIn · " + copy["Nikola Topalov"], LINKEDIN),
        ("nikolatopalov.com", f"https://nikolatopalov.com/{language}/"),
    ]
    for index, (label, href) in enumerate(links):
        text(c, x, 82 + 14 * index, label, size=9.35, color=BLUE, href=href)


def section_title(c, x, y, title, end, size):
    title_end = text(c, x, y, title, SERIF, size)
    if title_end + 14 < end:
        line(c, title_end + 9, end, y - 4.5)
    return y + 22


def primary_column(c, copy, language):
    width = MAIN_END - MARGIN
    print_copy = PRINT_COPY[language]
    y = section_title(c, MARGIN, 188, copy["Selected projects"], MAIN_END, 19.8)
    reference_check_link(c, y, language)
    sections = {"eventy": "performance", "procurement-workbench": "lost-reply", "geometry-engine": "case-evidence", "data-mining": "case-evidence"}
    for title, slug, stack in PROJECTS:
        case_url = f"https://nikolatopalov.com/{language}/work/{slug}/"
        if slug in sections:
            case_url += "#" + sections[slug]
        project_link(c, y, title, case_url, size=12)
        text(c, MARGIN, y + 14, copy.get(stack, stack), size=9, color=MUTED)
        y += 29
        y = paragraph(c, MARGIN, y, print_copy[slug], width, size=9.75, leading=13)
        y += 17
    y = section_title(c, MARGIN, y + 8, copy["Experience"], MAIN_END, 19.8)
    for institution, details, description in POSITIONS:
        role, dates = copy[details].rsplit(" · ", 1)
        title_end = text(c, MARGIN, y, copy[institution], BOLD, 11.6)
        date_start = MAIN_END - measure(dates, SANS, 9.1)
        assert title_end + 6 < date_start
        text(c, date_start, y, dates, SANS, 9.1, MUTED)
        y = paragraph(c, MARGIN, y + 14, role, width, face=BOLD, size=9.3,
                      leading=12.3, color=BLUE)
        y = paragraph(c, MARGIN, y + 15, copy[description], width,
                      size=9.75, leading=13) + 22
    if y - 22 > PAGE_HEIGHT - 32:
        raise ValueError(f"{language}: main column exceeds page at {y-22:.1f} pt")


def side_column(c, copy, language):
    x, end = RAIL_START + 13, RIGHT - 13
    width = end - x

    def heading(y, value):
        title = copy[value]
        size = min(15.8, 15.8 * width / measure(title, SERIF, 15.8))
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
                          ("APIs & tools", "REST, Git, Maven, JUnit, Linux/UNIX, GitHub Actions")]:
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
    top_block(c, copy, language)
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
