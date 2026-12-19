import {
  editorialBoardDescription,
  email,
  github,
  linkedin,
  phone,
  phoneHref,
  resumePath,
} from "../src/catalog.ts";
import { escape, externalHref, languageRows, page } from "./layout.mjs";
import { works } from "./exhibition.mjs";
import { icon } from "./icons.mjs";
import resumeLinks from "./resume-links.json" with { type: "json" };

const projectEvidence = [
  [
    "paper-trail",
    "TypeScript · Python · SQLite · RAG prototype",
    "I indexed 18,760 descriptions from 73,931 UK Contracts Finder records and trained a gradient boosting model to rerank BM25 results. On 7,665 held-out tender titles, correct first matches rose from 4,679 (61.04%) to 4,786 (62.44%). I checked the process ID, award value and notice URL. The model corrected 126 misses and introduced 19 new errors.",
  ],
  [
    "parallax",
    "TypeScript · HTTP · Kubernetes",
    "I reproduced a stale read across two Kubernetes pods. One request saw a new value and a later request saw the old one. I built a checker that ruled out all six possible orders and compared it with exhaustive search on 3,712 test cases.",
    "#experiment",
  ],
  [
    "keyframe",
    "Docker · Kubernetes · TypeScript",
    "I modeled 4,096 polling schedules for three pods. At tick 4, every mounted file was current, yet at least one process still used the old credential in 3,096 schedules. In a separate Kubernetes experiment, I tracked which readers picked up the change after a reload and which needed a new pod.",
    "#experiment",
  ],
  [
    "procurement-workbench",
    "TypeScript · REST · Java Swing",
    "Built web and Java clients that flag invoice errors even when totals match. In a SQLite test, retrying after a timeout created two orders of 12 units each. Reusing the idempotency key prevented duplication. Changing the quantity with that key returned HTTP 409.",
    "#lost-reply",
  ],
  [
    "data-mining",
    "Python · scikit-learn · UCI Online Retail",
    "I kept 390,545 of the 541,909 invoice lines in UCI Online Retail to predict repeat purchases within 30 days. In a later test period with 2,559 customers, gradient boosting reached 0.705 ROC AUC compared with 0.691 for purchase frequency. Ranking by purchase frequency identified more repeat buyers in the top 511 (396 versus 375).",
    "#case-evidence",
  ],
  [
    "eventy",
    "C++23 · Seat reservations",
    "I sorted each batch once and used binary search to check for occupied seats. In a local benchmark, median validation time for 4,096 requested seats fell from 21.91 ms to 0.232 ms. In a separate check, both versions matched an independent seat map on all 2,000 reservation batches.",
    "#performance",
  ],
  [
    "geometry-engine",
    "Java 17 · Maven · JUnit",
    "Built a Java library that computes convex hulls in O(n log n) time, then calculates their area, perimeter and centroid. All 36 JUnit tests pass. One test shuffles 100 random point clouds and checks that each hull stays the same.",
    "#case-evidence",
  ],
];

function projectEntry([id, stack, outcome, fragment = ""]) {
  const { title } = works.find((project) => project.id === id);
  const referenceCheck =
    id === "paper-trail"
      ? `<p><a href="/work/paper-trail/#reference-check">Compare two Peppol rules on 24 UBL invoice samples</a></p>`
      : "";
  return `<article class="cv-entry"><h3><a href="/work/${id}/${fragment}">${escape(title)}</a></h3><p class="cv-meta">${escape(stack)}</p><p>${escape(outcome)}</p>${referenceCheck}</article>`;
}

function position(title, employer, dates, description) {
  return `<article class="cv-entry"><h3>${escape(employer)}</h3><p class="cv-meta">${escape(title)} · ${dates}</p><p>${escape(description)}</p></article>`;
}

// All essential actions are plain links so they work in a limited in-app browser.
function fileActions(preview = false) {
  const view = preview
    ? '<a class="cv-switch" href="#main">Read as text</a>'
    : '<a class="cv-switch" href="#preview">Preview PDF</a>';
  return `<div class="cv-options">
    <div class="cv-files">${view}<a class="cv-download" href="${resumePath}" download>${icon("download")}Download résumé (PDF)</a></div>
    <details class="cv-save">
      <summary>Other ways to save</summary>
      <div class="cv-save-tools">
        <button type="button" data-share-pdf hidden>Save or share PDF</button>
        <button type="button" data-print-pdf hidden>Print a copy</button>
        <a href="${resumePath}?view=inline">Open original PDF</a>
        <button type="button" data-copy-pdf hidden>Copy download link</button>
      </div>
      <p class="cv-hint">Download the original PDF to keep the links active. If this app blocks downloads, open the link in your browser.</p>
      <p class="cv-feedback" role="status"></p>
    </details>
  </div>`;
}

function previewSheet(language) {
  const directory = [];
  const links = resumeLinks[language]
    .map(([uri, label, x, y, width, height]) => {
      const href = uri.replace(/^https:\/\/nikolatopalov\.com\//, "/");
      const destination = href.startsWith("https:")
        ? externalHref(href)
        : `href="${escape(href)}"`;
      directory.push(`<a ${destination}>${escape(label)}</a>`);
      return `<a ${destination} aria-label="${escape(label)}" style="left:${x}%;top:${y}%;width:${width}%;height:${height}%"></a>`;
    })
    .join("");
  return `<section class="cv-preview" id="preview" aria-label="Résumé preview" tabindex="-1">
    <div class="cv-bar"><div><strong>Nikola Topalov</strong><span>PDF · 1 page</span></div>${fileActions(true)}</div>
    <input class="cv-zoom" type="checkbox" id="zoom-page"><label for="zoom-page">Enlarge page</label>
    <details class="cv-directory"><summary>Links in this PDF</summary><div>${directory.join("")}</div></details>
    <div class="cv-paper" role="region" aria-label="One-page résumé" tabindex="0">
      <div class="cv-page"><img src="/media/resume-en.svg" alt="Nikola Topalov’s résumé. Use Read as text for the accessible version." width="595" height="842">${links}</div>
    </div>
  </section>`;
}

export function resumePage(language = "en") {
  return page({
    path: "/resume/",
    active: "Résumé",
    entry: "entries/resume",
    title: "Résumé — Nikola Topalov",
    description:
      "Nikola Topalov’s software engineering résumé. Explore projects in distributed systems, search and machine learning, plus experience at SAP Labs Bulgaria and Sofia University.",
    body: `<main id="main" class="cv-sheet">${previewSheet(language)}<div class="cv-inner">
      <header class="cv-header"><div><h1>Nikola Topalov</h1><p class="cv-role">Software Engineering Student</p><p class="cv-summary">Distributed systems, information retrieval and machine learning</p></div>
      <div class="cv-contact">${fileActions()}<p>Sofia, Bulgaria</p><a href="mailto:${email}">${email}</a><a href="${phoneHref}">${phone}</a><div class="cv-social"><a ${externalHref(github)}>GitHub</a><a ${externalHref(linkedin)}>LinkedIn</a></div></div></header>
      <div class="cv-columns"><div class="cv-main"><section aria-labelledby="cv-projects"><h2 id="cv-projects">Selected projects</h2>${projectEvidence.map(projectEntry).join("")}</section>
      <section aria-labelledby="cv-experience"><h2 id="cv-experience">Experience</h2>
      ${position("Business Network Intern – Solution Support Associate", "SAP Labs Bulgaria", "2026–2026", "Became familiar with SAP Joule and worked with cXML documents and Jira during onboarding for SAP Business Network support.")}
      ${position("Geometry Teaching Assistant", "Sofia University", "2023–2026", "Taught projective geometry and wrote interactive exercises for students to test constructions and build proofs.")}
      ${position("Landscape Architecture & Project Management", "Landika Ltd.", "2020–2026", "Coordinated design changes with clients and contractors and incorporated them into 2D and 3D AutoCAD drawings.")}
      </section></div><div class="cv-rail">
      <section aria-labelledby="cv-education"><h2 id="cv-education">Education</h2><p class="cv-meta">2022–present</p><h3>BSc in Software Engineering</h3><p>Sofia University “St. Kliment Ohridski”<br>Faculty of Mathematics and Informatics</p></section>
      <section aria-labelledby="cv-skills"><h2 id="cv-skills">Technical skills</h2><dl class="cv-skills"><dt>Programming</dt><dd>Python, TypeScript, Java, C++, SQL</dd><dt>Machine learning &amp; data</dt><dd>scikit-learn, pandas, SQLite, PostgreSQL</dd><dt>APIs &amp; tools</dt><dd>Docker, Kubernetes, Linux, REST, Git, GitHub Actions</dd></dl></section>
      <section aria-labelledby="cv-languages"><h2 id="cv-languages">Languages</h2><dl class="cv-languages">${languageRows}</dl></section>
      <section aria-labelledby="cv-academic"><h2 id="cv-academic">Academic work</h2><h3>Editorial Board Member</h3><p><cite>Mathematics Plus</cite></p><p>${escape(editorialBoardDescription)}</p><h3>Medalist</h3><p>Bulgarian National Mathematical Olympiad</p></section>
      </div></div></div></main>`,
  });
}
