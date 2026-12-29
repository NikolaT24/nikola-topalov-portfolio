import { inline, display } from "./math.mjs";
import { readFileSync } from "node:fs";
import { chapterNavigation, page, escape, externalHref } from "./layout.mjs";
import { structuresPage } from "./structures.mjs";
import { icon } from "./icons.mjs";
import {
  explore,
  makeSchedule,
  replay,
} from "../src/engineering/concurrency.ts";
import {
  nearLine,
  orient,
  exactProducts,
  verifyKernel,
} from "../src/engineering/precision.ts";
import {
  studies,
  raceStats,
  raceDisplay,
  precisionDisplay,
  traceRows,
  formatted,
} from "../src/engineering/views.ts";
export const labPaths = [
  "/engineering/concurrency/",
  "/engineering/precision/",
  "/engineering/structures/",
];
const download = "/downloads/engineering-labs.zip";
const labLink = (href, label) =>
  `<a class="bench-link" href="${href}">${label}</a>`;
const reader = (path) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");
const native = reader("public/downloads/seat-race.cpp");
const kernel = reader("src/engineering/precision.ts");
function excerpt(source, first, last) {
  const start = source.indexOf(first),
    end = source.indexOf(last, start);
  if (start < 0 || end <= start)
    throw new Error("Missing implementation excerpt in the engineering lab.");
  return escape(source.slice(start, end).trimEnd());
}
const coreCxx = excerpt(native, "Outcome run_once(", "bool parse(");
const coreTs = excerpt(
  kernel,
  "export function orient",
  "/** A separate algebraic",
);
const preset = nearLine(1);
const [presetP, presetQ] = exactProducts(preset);
const zeroJS = `<noscript><p class="lab-noscript">The figures and receipts below come from the reference run. Download the source to reproduce the experiment locally.</p></noscript>`;
export function engineeringBench() {
  const example = replay(2, makeSchedule(2, "reads-first"), "split");
  return `<section class="bench-feature" id="bench" aria-label="Engineering bench"><div class="wrap"><div class="bench-banner"><p class="eyebrow"><span></span>Engineering bench</p><nav class="study-nav" aria-label="Choose an engineering experiment"><a href="${labPaths[0]}" data-home-study="race" aria-current="true">Concurrency</a><a href="${labPaths[1]}" data-home-study="precision">Exact geometry</a><a href="${labPaths[2]}" data-home-study="structures">Data structures</a></nav></div>
  <div class="bench-spread"><div class="bench-intro"><h2><span id="bench-title">${studies.race.title}</span><br><em id="bench-italic">${studies.race.italic}</em></h2><p id="bench-copy">${studies.race.description}</p><a class="bench-link" id="bench-deep" href="${labPaths[0]}">${studies.race.link}</a></div>
  <div class="home-scope"><div class="scope-toolbar"><span class="code-file" id="bench-file">seat-race.cpp</span><div class="scope-toggle" role="group" aria-label="Choose a comparison"><button type="button" class="js-only" data-home-option="0" aria-pressed="true">Split check</button><button type="button" class="js-only" data-home-option="1" aria-pressed="false">Atomic claim</button></div></div><div id="home-readout">${raceStats(example.at(-1))}</div><p class="sr" id="home-announce" role="status"></p></div></div></div></section>`;
}
function header(kind, kicker, title, italic, body, aside, code) {
  const isRace = kind === "concurrency";
  const navigation = chapterNavigation("Engineering experiments", [
    [labPaths[0], "Concurrency", isRace],
    [labPaths[1], "Exact geometry", !isRace],
    [labPaths[2], "Data structures", false],
  ]);
  return `<div class="study-cap"><div class="wrap lab-heading"><nav aria-label="Breadcrumb" class="case-bread"><a href="/#bench">Engineering bench</a><span>/</span><span>${isRace ? "Concurrency" : "Exact geometry"}</span></nav>
  <div class="engineering-head"><div><p class="eyebrow"><span></span>${kicker}</p><h1>${title}<br><em>${italic}</em></h1><p class="lab-lede">${body}</p></div><aside class="contract-note"><span class="code-file">${code}</span><h2>Invariant</h2><p>${aside}</p></aside></div></div></div>${navigation}`;
}
function end(other, project, projectTitle) {
  return `<div class="lab-end"><a class="text-link" href="/work/${project}/">Related project <strong>${projectTitle}</strong></a>${labLink(studies[other].href, studies[other].link)}<a class="text-link" href="${download}" download>Download the lab sources</a></div>`;
}
function sourceDetails(title, code) {
  return `<details class="proof code-proof"><summary>${title}</summary><pre class="source-code" tabindex="0"><code>${code}</code></pre></details>`;
}
function racePage() {
  const initial = replay(2, makeSchedule(2, "reads-first"), "split");
  const naive = explore(2, "split"),
    fixed = explore(2, "cas");
  return page({
    title: "Concurrency Lab — Nikola Topalov",
    description:
      "Step through two clients booking one seat, compare an atomic claim, exhaustively explore valid schedules and reproduce the race with a C++20 program.",
    path: labPaths[0],
    active: "Engineering",
    type: "article",
    body: `<main id="main" class="engineering-page" data-engineering="concurrency">${header("concurrency", "Concurrency / C++20", "One seat.", "Two confirmations.", "Both clients can read the same free seat before either writes. Step through the execution, then replace the unconditional store with compare-exchange.", "At most one client receives a successful reservation.", "seat-race.cpp")}
  <section class="instrument-bay"><div class="wrap"><div class="instrument-layout"><div class="console-form"><h2>Set the schedule</h2><fieldset><legend>Write policy</legend><div class="lab-segment"><button type="button" data-policy="split" aria-pressed="true">Split check</button><button type="button" data-policy="cas" aria-pressed="false">Atomic claim</button></div></fieldset><div class="form-pair"><label>Clients<select id="race-clients" disabled><option>2</option><option>3</option><option>4</option></select></label><label>Ordering<select id="race-pattern" disabled><option value="reads-first">All read first</option><option value="serial">One at a time</option><option value="reverse">Reverse commits</option></select></label></div><p id="policy-note">A client that observed a free seat writes its ID even if another client has since claimed it.</p>${zeroJS}</div>
  <div class="deep-scope"><div id="race-board">${raceDisplay(initial, 4, 2)}</div><div class="trace-control js-only"><button id="race-play" class="run-control" type="button">Replay trace</button><button id="race-back" type="button" aria-label="Previous event">Previous</button><label class="sr" for="race-cursor">Applied events</label><input id="race-cursor" type="range" min="0" max="4" value="4"><button id="race-next" type="button" disabled aria-label="Next event">Next</button><output id="race-position" for="race-cursor">4 / 4</output></div></div></div>
  <details class="paper-detail"><summary>Event-by-event transcript</summary><div class="table-wrap"><table class="trace-table"><caption class="sr">Event log for the selected schedule</caption><thead><tr><th>Step</th><th>Operation</th><th>Owner</th><th>Confirmations</th></tr></thead><tbody id="race-events">${traceRows(initial, 4)}</tbody></table></div></details><a class="run-permalink" id="race-permalink" href="/engineering/concurrency/?clients=2&amp;policy=split&amp;order=reads-first&amp;step=4">Permalink to this execution</a><p id="race-live" role="status" class="sr"></p></div></section>
  <div class="wrap lab-editorial"><section class="lab-chapter"><div><p class="eyebrow"><span></span>Model checking</p><h2>Every valid <em>ordering.</em></h2><p>Each client performs a read before its own commit. A depth-first search enumerates the interleavings. A schedule fails when the confirmation count exceeds one.</p><p>With two clients, the split check fails in four of the six possible schedules. To estimate how often that happens in production, we would need timings from real requests.</p></div><div class="verification-panel"><div class="result-head"><h3>Schedule explorer</h3><span id="explore-clients">2 clients</span></div><div class="result-row"><span>Legal schedules</span><strong id="schedule-total">${naive.total}</strong></div><div class="result-row"><span>Split-check violations</span><strong id="split-fail">${naive.violations}</strong></div><div class="result-row"><span>Atomic-claim violations</span><strong id="cas-fail">${fixed.violations}</strong></div><div class="actions js-only"><button type="button" class="button primary" id="race-explore">Check every schedule</button><button type="button" class="quiet-action" id="race-witness">Load a failing order</button></div><p id="sweep-status" role="status">Reference run for two clients.</p></div></section>
  <section class="lab-chapter"><div><p class="eyebrow"><span></span>Native reproduction</p><h2>Real <em>threads.</em></h2><p>A C++20 barrier holds every thread after the read. Once released, they race on one atomic integer. With this forced ordering, the split check confirms every client. Compare-exchange grants the seat to one.</p><p>The native harness runs 100 forced races each with two, three, and four threads. All 300 split-check trials produced duplicate confirmations. All 300 compare-exchange trials confirmed exactly one owner.</p><a class="text-link" href="/downloads/seat-race.cpp" download>Download seat-race.cpp</a></div><div class="technical-note"><h3>Where the claim takes effect</h3><p>The winning thread changes the owner from zero to its client ID in a single compare-exchange. That is the linearization point for a successful booking. The other threads see an occupied seat when they attempt the same change.</p>${sourceDetails("Read the C++ thread function", coreCxx)}<p class="source-ref">Language reference · <a ${externalHref("https://eel.is/c++draft/atomics.types.operations")}>Atomic operations in C++</a></p></div></section>${end("precision", "eventy", "Eventy")}</div></main>`,
  });
}
function fields() {
  return ["A", "B", "C"]
    .map(
      (p, i) =>
        `<fieldset class="coord-row"><legend>Point ${p}</legend>${["x", "y"].map((dim, j) => `<label><span>${dim}</span><input aria-label="Point ${p} ${dim}" data-coord="${i * 2 + j}" inputmode="numeric" type="number" step="1" min="-1000000000" max="1000000000" required value="${preset[i][j]}"></label>`).join("")}</fieldset>`,
    )
    .join("");
}
function precisionPage() {
  const sample = verifyKernel(42),
    initial = orient(preset);
  return page({
    title: "Precision Lab — Nikola Topalov",
    description:
      "Investigate floating-point cancellation with editable points, a certified orientation filter, exact integer arithmetic, and a seeded independent verifier.",
    path: labPaths[1],
    active: "Engineering",
    type: "article",
    body: `<main id="main" class="engineering-page" data-engineering="precision">${header("precision", "Numerical robustness / TypeScript", "The turn", "that vanished.", "A triangle with a signed double area of one can look perfectly flat in binary64. Edit the coordinates and follow the decision from rounded products to an exact sign.", "The returned turn must match the determinant over the integers.", "precision.ts")}
  <section class="instrument-bay"><div class="wrap"><div class="instrument-layout"><form id="coords-form" class="console-form"><h2>Set the points</h2><label>Input family<select id="kernel-preset" disabled><option value="plus">Near-collinear · left turn</option><option value="minus">Near-collinear · right turn</option><option value="zero">Exactly collinear</option><option value="ordinary">Small triangle</option><option value="custom" disabled>Custom coordinates</option></select></label><div class="coord-grid">${fields()}</div><button class="paper-button js-only" type="submit">Evaluate coordinates</button><p class="form-feedback" id="coord-status" role="status"></p><a class="run-permalink" id="kernel-permalink" href="/engineering/precision/">Permalink to these inputs</a>${zeroJS}</form>
  <div class="deep-scope"><div id="precision-board">${precisionDisplay(preset)}</div><div class="product-list"><div><span>Exact product p</span><code id="product-p">${presetP}</code></div><div><span>Exact product q</span><code id="product-q">${presetQ}</code></div><div><span>Filter error bound</span><code id="error-bound">${initial.bound.toPrecision(4)}</code></div></div></div></div></div></section>
  <div class="wrap lab-editorial"><section class="lab-chapter"><div><p class="eyebrow"><span></span>Property testing</p><h2>Check the <em>predicate.</em></h2><p>Exhaust all ordered triples on a ${inline`5 \times 5`} integer lattice, then generate 4,096 wide-coordinate and 4,096 near-collinear cases from a seed. A separate BigInt shoelace calculation supplies the reference sign.</p><p>The near-collinear family deliberately stresses cancellation. Each result belongs to the displayed seed and corpus.</p></div><div class="verification-panel"><div class="result-head"><h3>Independent verifier</h3><label>Seed <input type="number" inputmode="numeric" id="kernel-seed" min="0" max="4294967295" step="1" value="42"></label></div><div class="result-row"><span>Triples checked</span><strong id="kernel-tested">${formatted(sample.tested)}</strong></div><div class="result-row"><span>Naïve sign errors</span><strong id="kernel-misses">${formatted(sample.naiveMisses)}</strong></div><div class="result-row"><span>Certified sign errors</span><strong id="kernel-errors">${sample.disagreements}</strong></div><div class="result-row"><span>Exact fallbacks</span><strong id="kernel-fallbacks">${formatted(sample.fallbacks)}</strong></div><button class="button primary js-only" type="button" id="kernel-verify">Run verification</button><p id="verify-status" role="status">Reference run · seed 42.</p></div></section>
  <section class="lab-chapter"><div><p class="eyebrow"><span></span>Implementation</p><h2>Float first. <em>Exact when needed.</em></h2><p>All six input coordinates are integers bounded by ${inline`10^9`} in magnitude. Their differences are exactly representable. The two products can still round to the same floating-point value.</p><a class="text-link" href="${download}" download>Download the kernel and tests</a></div><div class="technical-note"><h3>When the fast sign is safe</h3><p>Let ${inline`p`} and ${inline`q`} be the rounded products. Compute their difference ${inline`d = p-q`} in binary64. With unit roundoff ${inline`u = 2^{-53}`}, the error bound is</p>${display`E = (3+16u)\,u\,\bigl(\lvert p\rvert + \lvert q\rvert\bigr).`}<p>If ${inline`\lvert d\rvert > E`}, the sign of ${inline`d`} is certified. Otherwise the kernel recomputes the determinant with integer arithmetic. The bound comes from Shewchuk’s first-stage orientation test.</p>${sourceDetails("Inspect the executed TypeScript", coreTs)}<p class="source-ref">Primary reference · <a ${externalHref("https://www.cs.cmu.edu/~quake/robust.html")}>Shewchuk on robust geometric predicates</a></p></div></section>${end("race", "geometry-engine", "Geometry Engine")}</div></main>`,
  });
}
export const engineeringPages = () => [
  [labPaths[0], racePage()],
  [labPaths[1], precisionPage()],
  [labPaths[2], structuresPage()],
];
