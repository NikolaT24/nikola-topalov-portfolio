import { inline } from "./math.mjs";
import { benchmarkPanel } from "./eventy-benchmark.mjs";
import {
  desktopReview,
  invoiceReview,
  requestConsole,
} from "./invoice-review.mjs";
import { evidencePanel } from "./evidence.mjs";
import { readFileSync } from "node:fs";
import { desktopCase, geometryDesktop, hullPanel } from "./geometry-study.mjs";
import { retryStudy } from "./retry-study.mjs";
import { caseResult } from "./case-results.mjs";
import { chapterNavigation, page, escape, externalHref } from "./layout.mjs";
import { icon } from "./icons.mjs";
import { projectNavigation } from "./project-navigation.mjs";
import { cloudPlot, linePlot } from "../src/figures.ts";
import {
  initialBookedSeats,
  initialCentres,
  seededCloud,
  clusterError,
} from "../src/domain.ts";

function codeExcerpt(file, start, end) {
  const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const first = source.indexOf(start),
    last = source.indexOf(end, first + start.length);
  if (first < 0 || last < 0)
    throw new Error("Review excerpt boundaries in " + file);
  return source.slice(first, last).trim();
}
const examples = {
  "geometry-engine": [
    "Java 17 · GeometryAlgorithms.java",
    codeExcerpt(
      "projects/geometry-engine/src/main/java/com/nikolat24/geometry/algorithms/GeometryAlgorithms.java",
      "public static List<Point2D> convexHull",
      "private static void appendBoundaryPoint",
    ),
    "/downloads/geometry-engine.zip",
    "Download the Java canvas and library",
  ],
  eventy: [
    "C++23 · SeatingPlan::canReserve",
    codeExcerpt(
      "public/downloads/SeatingPlan.cpp",
      "bool SeatingPlan::canReserve(const std::vector<Seat>& seats)",
      "void SeatingPlan::reserve(int count)",
    ),
    "/downloads/SeatingPlan.cpp",
    "Download the seating plan source",
  ],
  "procurement-workbench": [
    "TypeScript · server/workbench.ts · running edge API",
    codeExcerpt(
      "server/workbench.ts",
      "export function reconcile",
      "function validInvoice",
    ),
    "/downloads/procurement-workbench.zip",
    "Download the API and clients",
  ],
  "data-mining": [
    "Python · mining-baseline.py · synthetic baseline",
    codeExcerpt(
      "public/downloads/mining-baseline.py",
      "def score_training_folds",
      "def main(",
    ),
    "/downloads/mining-baseline.py",
    "Download the evaluation script",
  ],
};
function gridlines() {
  let d = "";
  for (let x = 10; x < 500; x += 24) d += `M${x} 0v240`;
  for (let y = 0; y <= 240; y += 24) d += `M0 ${y}h500`;
  return `<path d="${d}" fill="none" stroke="#31322f" stroke-width=".7"/><path d="M0 120h500M250 0v240" stroke="#777369" stroke-width="1"/>`;
}
const drawHere = (text) => `<p class="demo-hint">${text}</p>`;
function instrument(id) {
  if (id === "geometry-engine") {
    const plot = linePlot(-1, 2);
    return `<div class="demo-instrument"><div class="instrument-head">Cartesian plane<span>x, y</span></div><svg id="line-plot" viewBox="0 0 500 240" role="img" aria-label="Two lines in the Cartesian plane">${gridlines()}<g id="line-drawing">${plot.drawing}</g></svg><div class="instrument-caption" id="line-result" role="status">${plot.message}</div></div><div class="demo-controls"><fieldset class="js-only"><legend>Line configuration</legend><div class="seg"><button data-preset="cross" aria-pressed="true">Crossing</button><button data-preset="parallel" aria-pressed="false">Parallel</button><button data-preset="same" aria-pressed="false">Coincident</button></div></fieldset><label class="js-only" for="line-slope">Second slope <output id="slope-out">−1</output><input id="line-slope" type="range" min="-2" max="2" step=".1" value="-1"></label><label class="js-only" for="line-offset">Second intercept <output id="offset-out">2</output><input id="line-offset" type="range" min="-4" max="4" step=".25" value="2"></label>${drawHere(`The fixed line is ${inline`y = 0.5x+1`}. The orange line is adjustable.`)}</div>`;
  }
  if (id === "eventy")
    return `<div class="demo-instrument"><div class="instrument-head">Sample theatre<span>4 × 6</span></div><div class="theatre-stage">Stage</div><div class="seat-map" role="group" aria-label="Sample theatre seats">${Array.from(
      { length: 24 },
      (_, i) => {
        const s = String.fromCharCode(65 + Math.floor(i / 6)) + ((i % 6) + 1);
        const booked = initialBookedSeats.includes(s);
        return `<button type="button" class="seat${booked ? " booked" : ""}" data-seat="${s}" aria-label="Seat ${s}${booked ? ", booked" : ""}" aria-pressed="false" disabled>${s}</button>`;
      },
    ).join(
      "",
    )}</div><div class="seat-key"><span>Free</span><span>Selected</span><span>Booked</span></div></div><div class="demo-controls"><label class="js-only" for="seat-batch">Reservation batch</label><input class="js-only" id="seat-batch" type="text" placeholder="A1, A2" autocomplete="off" spellcheck="false"><div class="actions js-only"><button class="button primary" id="book-seats">Reserve seats</button><button class="button secondary" id="reset-seats">Reset</button></div><p class="js-only" id="seat-result" role="status">Choose seats on the plan or type a comma-separated batch.</p>${drawHere("C3 and C4 are already booked. Try A1, C3 to check that A1 remains free.")}</div>`;
  if (id === "procurement-workbench") return requestConsole();
  const pts = seededCloud(),
    centers = initialCentres();
  return `<div class="demo-instrument"><div class="instrument-head">Seeded scatter plot<span>90 observations</span></div><svg id="cloud" viewBox="0 0 310 240" role="img" aria-label="Three groups of points and their cluster centres">${cloudPlot(pts, centers)}</svg></div><div class="demo-controls"><dl class="readouts"><div><dt>Iteration</dt><dd id="iteration">0</dd></div><div><dt>Squared error</dt><dd id="inertia">${clusterError(pts, centers).toFixed(0)}</dd></div></dl><div class="actions js-only"><button id="step-cluster" class="button primary">Next iteration</button><button id="reset-cluster" class="button secondary">Reset</button></div><p id="cluster-state" role="status">The circled crosses mark the three current centroids.</p></div>`;
}
const demoActions = {
  "geometry-engine": "Try the geometry demo",
  eventy: "Try a reservation",
  "procurement-workbench": "Review an invoice",
  "data-mining": "Compare the rankings",
};
export function casePage(entry) {
  const project = entry.id === "geometry-engine" ? desktopCase(entry) : entry;
  const direct = project.id === "procurement-workbench";
  const forecast = project.id === "data-mining";
  const downloads = {
    "geometry-engine": [
      "/downloads/geometry-engine.zip",
      "Download Java project",
    ],
    "procurement-workbench": [project.source, "Download the invoice clients"],
  };
  const download = downloads[project.id];
  const sourceAction = download
    ? `<a class="button secondary" href="${escape(download[0])}" download>${icon("download")}${download[1]}</a>`
    : `<a class="button secondary" ${externalHref(project.source)}>${icon("github")}Source on GitHub</a>`;
  const snippet = examples[project.id];
  const evidence = evidencePanel(
    project.id,
    download && !direct ? project.source : undefined,
  );
  const chapters = direct
    ? [
        ["#client-review", "Invoice review"],
        ["#demo", "Request console"],
        ["#lost-reply", "The lost reply"],
        ["#desktop-client", "Java Swing"],
      ]
    : [];
  if (project.id === "eventy") chapters.push(["#performance", "Benchmark"]);
  if (forecast) {
    chapters.push(
      ["#case-evidence", "Forecast"],
      ["#synthetic-baseline", "Synthetic baseline"],
    );
  } else if (evidence) chapters.push(["#case-evidence", "Evidence"]);
  if (!direct) chapters.push(["#demo", "Demo"]);
  if (project.id === "geometry-engine")
    chapters.push(["#java-canvas", "Java Swing"]);
  chapters.push(["#architecture", "Architecture"]);
  return page({
    title: project.title + " — Nikola Topalov",
    description: project.blurb,
    path: "/work/" + project.id + "/",
    active: "Work",
    styles: direct ? ["retry-study"] : forecast ? ["forecast"] : [],
    type: "article",
    body: `<main id="main" class="case-page" data-project="${project.id}"><div class="case-cap"><div class="wrap"><div class="case-bread"><a href="/#work">Selected work</a><span>/</span><span>${project.category}</span></div>
  <div class="case-head"><div><p class="case-type">${project.tags.join(" · ")}</p><h1>${project.title}</h1><p class="case-blurb">${project.blurb}</p><div class="actions"><a class="button primary" href="${direct ? "#client-review" : forecast ? "#case-evidence" : "#demo"}">${icon("play")}${demoActions[project.id]}</a>${sourceAction}</div></div>${caseResult(project.id)}</div>
  </div></div>${chapterNavigation("Case study sections", chapters)}<div class="wrap">${direct ? invoiceReview() : ""}${project.id === "eventy" ? benchmarkPanel() : ""}${evidence}<section class="case-section" id="demo"><p class="eyebrow"><span></span>Interactive demonstration</p><h2>${project.demo}</h2><p class="section-copy">${project.demoNote}</p><noscript><p>Enable JavaScript to operate this demo. The case study and downloads below work without it.</p></noscript>${project.id === "geometry-engine" ? hullPanel() : ""}<div class="demo-layout">${instrument(project.id)}</div></section>
  ${direct ? retryStudy() + desktopReview() : ""}${project.id === "geometry-engine" ? geometryDesktop() : ""}<section class="case-section" id="architecture"><p class="eyebrow"><span></span>Implementation</p><h2>Architecture and testing</h2><div class="case-story"><article><h3>Architecture</h3><p>${project.design}</p><div class="stage-list">${project.stages.map(([label, body]) => `<details><summary>${label}</summary><p>${body}</p></details>`).join("")}</div></article><article><h3>Engineering challenge</h3><p>${project.challenge}</p><h3>Testing &amp; evidence</h3><p>${project.testing}</p><details class="proof"><summary>${forecast ? "Synthetic classifier code" : "Implementation excerpt"}</summary><p class="code-label">${snippet[0]}</p><pre class="source-code" tabindex="0"><code>${escape(snippet[1])}</code></pre><a class="text-link" href="${snippet[2]}" download>${snippet[3]}</a>${direct ? ' <a class="text-link" href="/files/#procurement-workbench">View project files</a>' : ""}</details></article></div></section>
  ${project.id === "geometry-engine" ? `<p class="case-followthrough">Portfolio extension · <a href="/engineering/precision/">Test a near-collinear triangle in the precision lab</a></p>` : project.id === "eventy" ? `<p class="case-followthrough">Portfolio extension · <a href="/engineering/concurrency/">Reproduce double booking with two native C++ threads</a></p>` : ""}${projectNavigation(project.id)}</div></main>`,
  });
}
