import { projects } from "../src/catalog.ts";
import { benchmarkHighlight } from "./eventy-benchmark.mjs";
import { aboutReveal } from "./about-reveal.mjs";
import { photographDialog } from "./camera-plate.mjs";
import { inline } from "./math.mjs";

export function opening() {
  return `<section class="recruiter-cover" id="overview" aria-labelledby="portfolio-name"><div class="wrap"><div class="recruiter-spread">
    <div class="recruiter-intro">
      <p class="recruiter-role"><span>Software engineering student</span><span>Sofia University</span></p>
      <h1 id="portfolio-name">Nikola <em>Topalov</em></h1>
      <p class="recruiter-lead">I build search tools that cite their sources.</p>
      <p class="recruiter-example">Why is the invoice €49 too high? Trace the answer in two languages, then see how Paper Trail performed on 7,665 UK tender searches. <a href="/work/paper-trail/#translation">Compare English and German</a></p>
      <div class="recruiter-actions"><a class="recruiter-primary" href="#work">Explore projects</a><a class="recruiter-secondary" href="/resume/">View résumé</a></div>
    </div>
    <div class="recruiter-plate">${aboutReveal()}
      <p class="recruiter-place">Sofia, Bulgaria · Former SAP intern</p>
    </div>
  </div></div>${photographDialog()}</section>`;
}

export function topologyStudy() {
  return `<details class="surface-study"><summary>A one-sided surface <span>Möbius strip</span></summary><div class="surface-content"><div><h3>Follow either edge.</h3><p>Give a rectangular strip a half turn and join its ends. Start on its rim and trace once around the centerline. You reach the opposite edge of the original rectangle. A second circuit brings you home.</p><p>The renderer measures position around the strip by ${inline`u`} and across it by ${inline`v`}. The seam identification ${inline`(u+2\pi,v)\sim(u,-v)`} exchanges the rectangle’s two long edges after one circuit. Together they form a single closed boundary.</p></div><figure class="print-figure"><div class="print-stage" id="strip-stage" role="img" aria-label="A Möbius strip rendered from its surface equations" data-angle="18">
        <img class="strip-poster" src="/media/mobius-print.webp" srcset="/media/mobius-small.webp 720w, /media/mobius-print.webp 1440w" sizes="(max-width:735px) 88vw, 640px" width="1440" height="760" decoding="async" loading="lazy" alt="Engraved lines follow a single strip through a half twist.">
        <canvas id="strip-canvas" hidden aria-hidden="true"></canvas>
      </div><figcaption><div><span>Möbius strip</span></div><div class="print-controls js-only"><span id="strip-help"><span class="pointer-hint">Drag to turn</span><span class="key-hint">Use arrow keys</span></span><div class="angle-tools"><button type="button" data-strip-step="-15" aria-label="Turn strip left">−</button><output id="strip-angle" aria-hidden="true">18°</output><button type="button" data-strip-step="15" aria-label="Turn strip right">+</button></div></div><a href="/source/strip.ts" class="print-source" aria-label="Read the Möbius renderer source">Source</a></figcaption></figure></div></details>`;
}

export const works = [
  {
    id: "paper-trail",
    title: "Paper Trail",
    category: "Evidence retrieval",
    groups: "engineering data",
    stack: "TypeScript · Python · SQLite · RAG prototype",
    premise: "Can a title lead you to the right contract?",
    outcome:
      "I indexed 18,760 UK tender descriptions. On 7,665 held-out titles, my model moved 126 correct results to first place and displaced 19 that BM25 had ranked first.",
    captionTitle: "The invoice demo",
    caption:
      "In this fictional case, invoice INV-204 bills for 14 units. The signed warehouse receipt GR-118 records 12.",
    target: "contracts",
    action: "Compare the searches",
  },
  {
    id: "procurement-workbench",
    groups: "engineering",
    stack: "TypeScript · REST · Java Swing",
    premise: "The order went through. The reply never came.",
    outcome:
      "A buyer retries a 12-unit order in my REST simulation. A plain retry records 24 units. Reusing the request key returns the original order and keeps the total at 12.",
    captionTitle: "Two ledgers after a timeout",
    caption:
      "Both servers saved the first order. Only the server that remembers its request key can send the same receipt twice.",
    target: "lost-reply",
    action: "Replay the timeout",
  },
  {
    id: "eventy",
    groups: "engineering",
    stack: "C++23 · Performance",
    premise: "A1 is free. C3 is taken. Book them together.",
    outcome: `Eventy leaves A1 free when the group booking fails. Sorting once cut median validation time for a ${benchmarkHighlight.size}-seat batch from ${benchmarkHighlight.original} ms to ${benchmarkHighlight.patched} ms in my local C++ benchmark.`,
    captionTitle: "One booking for the whole group",
    caption:
      "The occupied seat cancels the group request. I checked the faster validator against a reference implementation on 2,000 batches.",
    target: "performance",
    action: "Inspect the benchmark",
  },
  {
    id: "geometry-engine",
    groups: "engineering",
    stack: "Java 17 · JUnit",
    premise: "Can moving one point double the area?",
    outcome:
      "I built a Java 17 library that computes convex hulls. Move the fourth point from (1, 1) to (4, 3) and a triangle of area 6 becomes a rectangle of area 12. All 36 JUnit tests pass.",
    captionTitle: "Four points, three vertices",
    caption:
      "The point (1, 1) lies inside the triangle. Only the three outer points determine its area of 6 square units.",
    target: "hull-example",
    action: "Compare the two shapes",
  },
  {
    id: "data-mining",
    groups: "data",
    stack: "Python · scikit-learn",
    premise: "Who buys again within 30 days?",
    outcome:
      "I ranked 2,559 customers from UCI Online Retail. Gradient boosting had the highest ROC AUC (0.705). In the top 511, purchase frequency found 21 more repeat buyers.",
    captionTitle: "Three ways to rank customers",
    caption:
      "With 511 customers on each list, purchase frequency found 396 repeat buyers, gradient boosting 375 and recency 282.",
    target: "case-evidence",
    action: "Change the list size",
  },
].map((work) => ({
  ...projects.find((project) => project.id === work.id),
  image: `/media/prints/${work.id}.svg`,
  width: 900,
  height: 560,
  ...work,
}));

function projectRow(project, selected) {
  const {
    id,
    title,
    stack,
    category,
    groups,
    image,
    width,
    height,
    premise,
    outcome,
    action,
    target,
  } = project;
  const path = `/work/${id}/`;
  return `<article class="project-card index-row" data-filter-kind="${groups}" data-work-row="${id}"${selected ? ' data-current=""' : ""}>
    <div class="index-link">
      <img class="index-thumb" src="${image}" loading="lazy" decoding="async" width="${width}" height="${height}" alt="">
      <div class="index-summary">
        <p class="row-stack">${stack}</p>
        <h3><a href="${path}" aria-describedby="subject-${id}">${title}</a></h3>
        <span class="sr" id="subject-${id}">${category}</span>
        <p class="row-outcome"><strong class="row-premise">${premise}</strong> ${outcome}</p>
        <div class="work-actions">
          ${id === "procurement-workbench" ? `<a class="work-detail-link" href="${path}#client-review">Review an invoice</a>` : ""}
          <a class="work-detail-link" href="${path}#${target}">${action}</a>
          ${id === "paper-trail" ? `<a class="work-detail-link" href="${path}#decision">Investigate the €49 discrepancy</a><a class="work-detail-link" href="${path}#reference-check">Test two e-invoicing rules</a>` : ""}
        </div>
      </div>
    </div>
  </article>`;
}

export function workIndex() {
  const [first] = works;
  return `<section id="work" class="project-index" aria-labelledby="works-title"><div class="wrap">
    <div class="index-head"><h2 id="works-title" data-reveal>Selected <em>work</em></h2>
      <div class="filters" role="group" hidden aria-label="Filter projects"><button data-filter="all" aria-pressed="true">All</button><button data-filter="engineering" aria-pressed="false">Engineering</button><button data-filter="data" aria-pressed="false">Data</button></div>
    </div>
    <div class="index-spread">
      <div class="index-rows">${works.map((project) => projectRow(project, project === first)).join("")}</div>
      <figure class="index-feature">
        <a id="feature-link" href="/work/${first.id}/" aria-label="Open the ${first.title} case study" tabindex="-1">${works.map((p) => `<img class="index-art" data-work-art="${p.id}" data-title="${p.captionTitle}" data-caption="${p.caption}" ${p === first ? 'data-current="" ' : ""}src="${p.image}" width="${p.width}" height="${p.height}" alt="" loading="lazy" decoding="async">`).join("")}</a>
        <figcaption><span class="feature-title" id="feature-title">${first.captionTitle}</span><span id="feature-caption">${first.caption}</span></figcaption>
      </figure>
    </div><p class="sr" id="filter-status" role="status"></p>
  </div></section>`;
}
