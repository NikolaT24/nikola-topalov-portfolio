import { escape, externalHref, origin } from "./layout.mjs";
import { icon, mark } from "./icons.mjs";
import { localizedPath } from "../src/language.ts";
import { github, resumePath } from "../src/catalog.ts";

const groups = [
  ["resume", "Résumé", [[resumePath.split("/").pop(), "Professional résumé"]]],
  [
    "paper-trail",
    "Paper Trail",
    [
      [
        "paper-trail.zip",
        "Award search benchmark, invoice investigator and tests",
      ],
      ["reference_check.py", "E-invoice reference checks in Python"],
    ],
    ["Paper-Trail", "Paper Trail on GitHub"],
  ],
  [
    "parallax",
    "Parallax",
    [["parallax.zip", "Trace checker, HTTP API and two-pod experiment"]],
    ["Parallax", "Parallax on GitHub"],
  ],
  [
    "keyframe",
    "Keyframe",
    [
      [
        "keyframe.zip",
        "Secret rotation model, Kubernetes lab and HTTP dashboards",
      ],
    ],
    ["Keyframe", "Keyframe on GitHub"],
  ],
  [
    "procurement-workbench",
    "Procurement Workbench",
    [
      ["procurement-workbench.zip", "Invoice clients and REST API"],
      ["InvoiceReview.java", "Offline invoice inspector for Java"],
    ],
  ],
  [
    "lost-reply",
    "The lost reply",
    [["lost-reply.zip", "Order replay, SQLite implementation and tests"]],
  ],
  [
    "eventy",
    "Eventy",
    [
      ["eventy-reservations-check.cpp", "Reservation checks"],
      ["SeatingPlan.cpp", "Seating plan implementation"],
      ["eventy-batch-benchmark.cpp", "Benchmark runner"],
      ["eventy-batch-results.json", "Recorded benchmark results"],
    ],
    ["Eventy_OOP_Practicum", "Eventy on GitHub"],
  ],
  [
    "geometry-engine",
    "Geometry Engine",
    [
      [
        "geometry-engine.zip",
        "Geometry Lab desktop app, Java library and tests",
      ],
      ["GeometryAlgorithms.java", "Convex hull and intersection algorithms"],
    ],
    ["Geometry-Java-Project", "Geometry Lab on GitHub"],
  ],
  [
    "data-mining",
    "Data Mining Suite",
    [
      ["mining-baseline.py", "Reproducible classifier evaluation"],
      ["mining-clustering-check.py", "DBSCAN cluster assignment check"],
    ],
    ["Data-Mining", "Data Mining on GitHub"],
  ],
  [
    "engineering-labs",
    "Engineering labs",
    [
      ["engineering-labs.zip", "Experiment sources and test suites"],
      ["seat-race.cpp", "Concurrent seat reservation comparison"],
      [
        "structures-reference.cpp",
        "Linked-list and search-tree reference checks",
      ],
    ],
  ],
  [
    "portfolio",
    "Portfolio",
    [["nikola-topalov-portfolio-source.zip", "Complete portfolio source"]],
    ["nikola-topalov-portfolio", "Portfolio on GitHub"],
  ],
];

const moreProjects = [
  ["AccentMirror", "AccentMirror", "JavaScript · Web Audio"],
  [
    "NikolaT24/blob/main/lab/review-budget.ipynb",
    "Review budget notebook",
    "Python",
  ],
  ["Computer-Networks", "LayerChain Engine", "C++17"],
  ["Interactive-Bezier-Curve-Visualizer", "Bézier subdivision", "JavaScript"],
  ["Fractals", "Fractals on Canvas", "JavaScript"],
  ["Geometry-Tool-Project", "Geometry Tool", "C++17"],
  ["Geometry", "Projective geometry", "C++17"],
  ["Differential-Equations-Project", "Cauchy problem", "MATLAB"],
  ["Greeting-Cards-WEB", "Greeting Cards", "JavaScript · PHP"],
  ["TeX-Projects", "Text transformations", "LaTeX"],
  ["Attendance-List", "Attendance list", "LaTeX"],
];

function repositoryLink([path, label]) {
  return `<a ${externalHref(github + "/" + path)}>${escape(label)}</a>`;
}

export function archiveReadmePath(filename) {
  return "/source/" + filename.replace(/\.zip$/, "-readme.txt");
}

function fileRow([filename, label], locale, id) {
  const zip = filename.endsWith(".zip");
  const file = localizedPath("/downloads/" + filename, locale);
  const preview = zip
    ? archiveReadmePath(filename)
    : filename.endsWith(".pdf")
      ? localizedPath("/resume/#preview", locale)
      : file + "?view=inline";
  const action = zip
    ? "Read README"
    : filename.endsWith(".pdf")
      ? "Open PDF"
      : "Read file";
  return `<li><div class="file-name"><strong id="${id}-title">${escape(label)}</strong><code translate="no">${escape(file.split("/").pop())}</code></div>
    <div class="file-actions"><a href="${preview}" aria-labelledby="${id}-open ${id}-title"><span id="${id}-open">${action}</span></a><a href="${file}" download aria-labelledby="${id}-save ${id}-title">${icon("download")}<span id="${id}-save">Download</span></a></div></li>`;
}

export function filesPage(locale) {
  const title = "Project files — Nikola Topalov";
  const description =
    "You may inspect and test my code privately. Reuse requires my written permission.";
  const heading =
    locale === "de" ? "Projekt<em>dateien</em>" : "Project <em>files</em>";
  const sections = groups
    .map(
      ([id, title, files, repository]) =>
        `<section id="${id}" aria-labelledby="${id}-title"><div class="group-heading"><h2 id="${id}-title">${escape(title)}</h2>${repository ? repositoryLink(repository) : ""}</div><ul class="file-list">${files.map((file, i) => fileRow(file, locale, id + "-" + i)).join("")}</ul></section>`,
    )
    .join("");
  const directory = moreProjects
    .map(
      (project) =>
        `<li>${repositoryLink(project)}<small translate="no">${escape(project[2])}</small></li>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0c0c14">
    <title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${origin}/files/"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/files.css"><link rel="stylesheet" href="/contact-icons.css">
    <meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${origin}/files/"><meta property="og:image" content="${origin}/media/social-cover.jpg"><meta property="og:image:alt" content="Nikola Topalov"><meta name="twitter:card" content="summary_large_image">
    <script type="module" src="/js/entries/files.js"></script></head><body>
    <a class="skip" href="#main">Skip to content</a><header><div class="rail"><a class="brand" href="/" aria-label="Nikola Topalov, home">${mark}<span>Topalov.</span></a>
      <nav aria-label="Primary"><a href="/#work">Projects</a><a href="/#profile">Experience</a><a href="/#notebook">Notebook</a><a href="/#contact">Contact</a></nav>
      <a class="resume" href="/resume/">Résumé</a><div class="header-tools"></div></div></header>
    <main id="main"><div class="intro"><div class="rail"><h1>${heading}</h1><p>${description}</p><div class="intro-links"><a href="/licenses/code.txt">Code license</a><a href="/licenses/notice.txt">Rights and credits</a><a ${externalHref(github)}>${escape(github.replace("https://", ""))}</a><a href="#github">More projects</a></div></div></div>
      <div class="rail">
      ${sections}
      <section id="github" aria-labelledby="github-title"><h2 id="github-title">More on GitHub</h2><ul class="repository-list">${directory}</ul></section></div>
    </main></body></html>`;
}
