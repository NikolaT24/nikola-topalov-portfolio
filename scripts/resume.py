"""Generate the one-page portfolio résumé after npm ci.

Requires Python 3, ReportLab 4, FontTools and Brotli.
Usage: python scripts/resume.py public/downloads/Nikola-Topalov-Resume.pdf
"""
from __future__ import annotations

import argparse
import json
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
POSITIONS = json.loads((ROOT / "scripts/resume-positions.json").read_text(encoding="utf-8"))
PDF_REVISION = "20261229"
PORTFOLIO = "https://nikolatopalov.com"
GITHUB = "https://github.com/NikolaT24"
LINKEDIN = "https://www.linkedin.com/in/nikola-topalov/"
EMAIL = "nikolatopalov10@gmail.com"
PHONE = "+359 889 988 366"
PAGE_WIDTH, PAGE_HEIGHT = A4
MARGIN, MAIN_END, RAIL_START = 37, 376, 397
RIGHT = PAGE_WIDTH - MARGIN
INK = HexColor("#181626")
BODY = HexColor("#28253a")
MUTED = HexColor("#524d67")
BLUE = HexColor("#523797")
RULE = HexColor("#cdc6e2")
RAIL = HexColor("#f1effb")
SANS, BOLD, SERIF = "Inter Text", "Inter Semibold", "Instrument Serif"


def load_fonts() -> None:
    modules = ROOT / "node_modules"
    inter = modules / "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"
    serif = modules / "@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2"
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
    last = text(c, x, top, title, SERIF, 23.5, INK)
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


PROJECTS = (
    ("Paper Trail", "paper-trail", "", "Python · TypeScript · SQLite",
     "Reranked BM25 results with gradient boosting. On 7,665 held-out UK tender titles, correct top results rose from 4,679 to 4,786.",
     "Bei 7.665 britischen Ausschreibungstiteln lieferte BM25 4.679 korrekte Ersttreffer. Mit Gradient Boosting stieg die Zahl auf 4.786."),
    ("AccentMirror", "accentmirror", "", "JavaScript · Web Audio · ONNX Runtime",
     "Transferred English intonation to Bulgarian. On 19 synthetic phrases, mean pitch movement error fell from 3.1 to 1.6 semitones.",
     "Ich übertrug englische Satzmelodien ins Bulgarische. Bei 19 synthetischen Phrasen sank der mittlere Fehler von 3,1 auf 1,6 Halbtöne."),
    ("Parallax", "parallax", "#experiment", "TypeScript · HTTP · Kubernetes",
     "Built a linearizability checker and reproduced a stale read across two pods. The checker matched exhaustive search on 3,712 test cases.",
     "Ich prüfte Lese- und Schreibzugriffe auf Linearisierbarkeit. In 3.712 Tests stimmten die Ergebnisse mit der vollständigen Suche überein."),
    ("Keyframe", "keyframe", "#experiment", "Docker · Kubernetes · TypeScript",
     "Simulated credential rotation across three pods. At tick 4, at least one pod still used the old credential in 3,096 of 4,096 schedules.",
     "Ich simulierte den Wechsel der Zugangsdaten für drei Pods. In 3.096 von 4.096 Abläufen nutzte in Schritt 4 noch ein Pod die alten Daten."),
    ("Procurement Workbench", "procurement-workbench", "#lost-reply", "TypeScript · REST · Java Swing",
     "Prevented duplicate orders after a timeout. In a SQLite test, retrying with the same idempotency key kept the total at 12 units instead of 24.",
     "Ein Idempotenzschlüssel verhinderte im SQLite-Test eine Doppelbestellung nach einem Timeout. Es blieb bei 12 statt 24 Stück."),
    ("Data Mining Suite", "data-mining", "#case-evidence", "Python · scikit-learn",
     "Ranked 2,559 customers. In the top 511, purchase frequency found 396 repeat buyers, compared with 375 for gradient boosting.",
     "Ich sortierte 2.559 Kunden nach Kaufhäufigkeit. Unter den ersten 511 waren 396 Wiederkäufer, beim Ranking mit Gradient Boosting 375."),
    ("Eventy", "eventy", "#performance", "C++23",
     "Sorted each reservation batch once. In a local benchmark with 4,096 seats, median validation time fell from 21.91 ms to 0.232 ms.",
     "Durch einmaliges Sortieren pro Anfrage sank die mediane Prüfzeit für 4.096 Plätze im lokalen Test von 21,91 ms auf 0,232 ms."),
    ("Geometry Engine", "geometry-engine", "#case-evidence", "Java 17 · Maven · JUnit",
     "Implemented an O(n log n) convex hull algorithm. Tested 100 point sets to verify that changing the input order preserved each hull.",
     "Meine Bibliothek berechnet konvexe Hüllen in O(n log n). Bei 100 Punktmengen blieb die Hülle auch nach dem Mischen der Punkte gleich."),
)


def project_list(c: Canvas, top: float, language: str) -> float:
    german = language == "de"
    prefix = "/de" if german else ""
    for title, slug, fragment, tools, english, deutsch in PROJECTS:
        path = f"/{slug}/" if slug == "accentmirror" else f"/work/{slug}/{fragment}"
        url = f"{PORTFOLIO}{prefix}{path}"
        project_link(c, top, title, url, size=12)
        start = MAIN_END - measure(tools, SANS, 9.3)
        if MARGIN + measure(title, BOLD, 12) + 18 > start:
            raise ValueError(f"Project title and tools overlap: {title}")
        text(c, start, top, tools, SANS, 9.3, MUTED)
        top = paragraph(c, MARGIN, top + 14.5, deutsch if german else english,
                        MAIN_END - MARGIN, size=9.85 if german else 10.1, leading=12.5)
        if slug == "paper-trail":
            top += 13.5
            reference_check_link(c, top, language)
        top += 19.5 if german else 18
    return top


def experience(c: Canvas, top: float, employer: str, role: str, date: str, detail: str) -> float:
    end = text(c, MARGIN, top, employer, BOLD, 12.35)
    date_x = MAIN_END - measure(date, SANS, 9.3)
    if end + 6 > date_x:
        raise ValueError(f"Employer and date overlap: {employer}")
    text(c, date_x, top, date, SANS, 9.3, MUTED)
    text(c, MARGIN, top + 14.3, role, BOLD, 9.5, BLUE)
    last = paragraph(c, MARGIN, top + 30.3, detail, MAIN_END - MARGIN)
    return last + 23


def header(c: Canvas, language="en", copy=None) -> None:
    def tr(label):
        return copy[label] if copy is not None else label

    # Expose the name as two selectable words, using the same faces as the cover.
    split = text(c, MARGIN - 2, 79, "Nikola", BOLD, 45)
    right = text(c, split + 10, 79, "Topalov", SERIF, 55, BLUE)
    assert right < MAIN_END - 2
    text(c, MARGIN, 110, tr("Software Engineering Student"), BOLD, 14.5)
    paragraph(c, MARGIN, 129, tr("Distributed systems, information retrieval and machine learning"),
              MAIN_END - MARGIN, size=10.1, leading=12, color=MUTED)
    x = RAIL_START + 12
    text(c, x, 47, tr("Sofia, Bulgaria"), BOLD, 10.6)
    contact = [
        (EMAIL, "mailto:" + EMAIL),
        (PHONE, "tel:" + PHONE.replace(" ", "")),
        ("github.com/NikolaT24", GITHUB),
        ("LinkedIn · Nikola Topalov", LINKEDIN),
        ("nikolatopalov.com", PORTFOLIO + ("/de/" if language == "de" else "/")),
    ]
    for row, (label, href) in enumerate(contact):
        text(c, x, 66 + 16 * row, label, BOLD if row == 4 else SANS, 9.8, BLUE, href=href)


def background(c: Canvas) -> None:
    # Thin, scalable curves echo the horizon. Keep the page white for printing.
    c.saveState()
    for i, color in enumerate(("#c7bef6", "#d9d3f6", "#b9acf0", "#8d7acf")):
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(0.55 if i < 3 else 0.9)
        c.bezier(MARGIN, PAGE_HEIGHT - 149 - 2.5 * i,
                 210, PAGE_HEIGHT - 175 + 4 * i,
                 371, PAGE_HEIGHT - 127 - i,
                 RIGHT, PAGE_HEIGHT - 155 + 2.5 * i)
    c.setFillColor(BLUE)
    c.circle(297.64, PAGE_HEIGHT - 147.25, 2, fill=1, stroke=0)
    rail_top, rail_bottom = 165, PAGE_HEIGHT - 34
    c.setFillColor(RAIL)
    c.roundRect(RAIL_START, PAGE_HEIGHT - rail_bottom, RIGHT - RAIL_START,
                rail_bottom - rail_top, 11, fill=1, stroke=0)
    c.restoreState()


def sidebar(c: Canvas) -> None:
    x, end = RAIL_START + 13, RIGHT - 13
    width = end - x

    def heading(top: float, value: str) -> None:
        text(c, x, top, value, SERIF, 21, INK)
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
    paragraph(c, x, 476, "Docker, Kubernetes, Linux, REST, Git, GitHub Actions", width, size=10.15)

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
    last = paragraph(c, x, 707, "I write mathematics articles and review submissions for the journal.",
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
    x = MARGIN
    text(c, x, top, label, SANS, 9.5, BLUE, href=url)
    line(c, x, x + measure(label, SANS, 9.5), top + 2.4, BLUE, 0.45)


def main_column(c: Canvas) -> None:
    top = section(c, MARGIN, 190, "Selected projects", MAIN_END)
    top = project_list(c, top, "en")

    top = section(c, MARGIN, top + 11, "Experience", MAIN_END)
    for job in POSITIONS:
        top = experience(c, top, job["employer"], job["role"], job["dates"], job["description"])
    bottom = top - 23
    if bottom > PAGE_HEIGHT - 36:
        raise ValueError(f"Résumé exceeds the safe page area at {bottom:.1f} pt")


def make_resume(target: Path) -> None:
    load_fonts()
    c = Canvas(str(target), pagesize=A4, pageCompression=1, invariant=1,
               initialFontName=SANS, lang="en")
    c.setTitle("Nikola Topalov | Software Engineering Résumé")
    c.setAuthor("Nikola Topalov")
    c.setCreator("Nikola Topalov")
    c.setSubject("Distributed systems, information retrieval and machine learning")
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
