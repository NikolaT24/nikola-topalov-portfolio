import { printCaptions } from "../src/print-captions.ts";
import { externalHref } from "./layout.mjs";
import {
  email,
  github,
  linkedin,
  projectPath,
  projects,
} from "../src/catalog.ts";
import contracts from "./paper-trail/standalone/benchmark/results.json" with { type: "json" };
import { benchmarkHighlight } from "./eventy-benchmark.mjs";
import { aboutReveal } from "./about-reveal.mjs";
import { photographDialog } from "./camera-plate.mjs";
import { inline } from "./math.mjs";

export function opening() {
  return `<section class="recruiter-cover" id="overview" aria-labelledby="portfolio-name"><div class="wrap"><div class="recruiter-spread">
    <div class="recruiter-intro">
      <p class="recruiter-role"><span>Software engineering student</span><span>Sofia University</span></p>
      <h1 id="portfolio-name">Nikola <em>Topalov</em></h1>
      <p class="recruiter-lead">I build search engines and test distributed systems.</p>
      <p class="recruiter-note">I’m based in Sofia, Bulgaria, where I taught geometry and interned at SAP.</p>
      <div class="recruiter-actions"><a class="recruiter-primary" href="#work">Explore projects</a><a class="recruiter-secondary" href="/resume/">View résumé</a></div>
      <div class="contact-links"><a ${externalHref(github)} aria-label="GitHub profile">GitHub</a><a ${externalHref(linkedin)}>LinkedIn</a><a href="mailto:${email}">Email</a></div>
    </div>
    <div class="recruiter-plate">${aboutReveal()}</div>
  </div>
  <div class="results">
    <a href="/work/paper-trail/#contracts"><strong>+${contracts.reranked.exact - contracts.bm25.exact}</strong><span>More correct top results than BM25 in 7,665 searches</span></a>
    <a href="/work/eventy/#performance"><strong>${(100 / benchmarkHighlight.patchedPercent).toFixed(1)}×</strong><span>Faster seat validation in my 4,096-seat C++ benchmark</span></a>
    <a href="/work/keyframe/#experiment"><strong>4,096</strong><span>Simulated schedules for Kubernetes Secret rotation</span></a>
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
    source: github + "/Paper-Trail",
    title: "Paper Trail",
    category: "Evidence retrieval",
    groups: "engineering data",
    stack: "TypeScript · Python · SQLite · RAG prototype",
    premise: "Can a title lead you to the right contract?",
    outcome:
      "I indexed 18,760 UK tenders. Across 7,665 test searches, my model corrected 126 first-place errors and lost 19 matches that BM25 got right.",
    target: "contracts",
    action: "Compare the searches",
  },
  {
    id: "accentmirror",
    source: github + "/AccentMirror",
    title: "AccentMirror",
    category: "Speech processing",
    groups: "engineering",
    image: "/media/accentmirror.jpg",
    width: 1280,
    height: 670,
    stack: "JavaScript · Web Audio",
    premise: "What would your English sound like in Bulgarian?",
    outcome:
      "Ask for the time in English and hear your intonation in Bulgarian. The recording stays on your device.",
    action: "Try with your microphone",
  },
  {
    id: "parallax",
    source: github + "/Parallax",
    title: "Parallax",
    category: "Distributed systems",
    groups: "engineering",
    stack: "TypeScript · HTTP · Kubernetes",
    premise: "A star appears. One request later, it’s gone.",
    outcome:
      "I reproduced a stale read on two Kubernetes pods. None of the six possible operation orders could explain both reads.",
    target: "experiment",
    action: "Replay the incident",
  },
  {
    id: "keyframe",
    source: github + "/Keyframe",
    title: "Keyframe",
    category: "Kubernetes Secret rotation",
    groups: "engineering",
    stack: "Docker · Kubernetes · TypeScript",
    premise: "Three pods. Three updated files. One failed login.",
    outcome:
      "In 3,096 of 4,096 simulated schedules, at least one pod still used the old credential at tick 4.",
    target: "experiment",
    action: "Replay the rotation",
  },
  {
    id: "procurement-workbench",
    groups: "engineering",
    stack: "TypeScript · REST · Java Swing",
    premise: "The order went through. The reply never came.",
    outcome:
      "Retry a 12-unit order. A plain retry records 24 units. Reuse the request key and the total stays at 12.",
    target: "lost-reply",
    action: "Replay the timeout",
  },
  {
    id: "eventy",
    groups: "engineering",
    stack: "C++23 · Performance",
    premise: "A1 is free. C3 is taken. Book them together.",
    outcome: `Eventy leaves A1 free when the group booking fails. Sorting once cut median validation time for a ${benchmarkHighlight.size}-seat batch from ${benchmarkHighlight.original} ms to ${benchmarkHighlight.patched} ms in my local C++ benchmark.`,
    target: "performance",
    action: "Inspect the benchmark",
  },
  {
    id: "geometry-engine",
    groups: "engineering",
    stack: "Java 17 · Swing",
    premise: "Can moving one point double the area?",
    outcome:
      "My Java Swing canvas redraws the convex hull as you add points. Move one point from (1, 1) to (4, 3) to double the area. All 48 JUnit tests pass.",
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
    source,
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
  const path = projectPath(id);
  return `<article class="project-card index-row" data-filter-kind="${groups}" data-work-row="${id}"${selected ? ' data-current=""' : ""}>
    <div class="index-link">
      <img class="index-thumb" src="${image}" loading="lazy" decoding="async" width="${width}" height="${height}" alt="">
      <div class="index-summary">
        <p class="row-stack">${stack}</p>
        <h3><a href="${path}" aria-description="${category}">${title}</a></h3>
        <p class="row-outcome"><strong class="row-premise">${premise}</strong> ${outcome}</p>
        <div class="work-actions">
          ${id === "procurement-workbench" ? `<a class="work-detail-link" href="${path}#client-review">Review an invoice</a>` : ""}
          <a class="work-detail-link" href="${path}${target ? "#" + target : ""}">${action}</a>
          ${source.startsWith("https:") ? `<a class="work-detail-link repo" ${externalHref(source)}>Source code<span class="sr"> · ${title}</span></a>` : `<a class="work-detail-link repo" href="${source}" download>Source ZIP<span class="sr"> · ${title}</span></a>`}
        </div>
        ${
          id === "paper-trail"
            ? `<details class="invoice-demo"><summary class="recruiter-example">Why is the invoice €49 too high?</summary><div class="work-actions">
          <a class="work-detail-link" href="${path}#decision">Investigate the €49 discrepancy</a>
          <a class="work-detail-link" href="${path}#translation">Compare English and German</a>
          <a class="work-detail-link" href="${path}#reference-check">Test two e-invoicing rules</a>
        </div></details>`
            : ""
        }
      </div>
    </div>
  </article>`.replace(/>\s+</g, "><");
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
        <a id="feature-link" href="${projectPath(first.id)}" aria-label="Open the ${first.title} case study" tabindex="-1"><img class="index-art" data-work-art="${first.id}" data-current="" src="${first.image}" width="${first.width}" height="${first.height}" alt="" loading="lazy" decoding="async"></a>
        <figcaption><span class="feature-title" id="feature-title">${printCaptions[first.id][0]}</span><span id="feature-caption">${printCaptions[first.id][1]}</span></figcaption>
      </figure>
    </div><p class="sr" id="filter-status" role="status"></p>
  </div></section>`;
}
