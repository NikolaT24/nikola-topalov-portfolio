import { opening, workIndex, topologyStudy } from "./exhibition.mjs";
import { icon } from "./icons.mjs";
import { languageRows, page } from "./layout.mjs";
import { engineeringBench } from "./engineering.mjs";
import { editorialBoardDescription, resumePath } from "../src/catalog.ts";
import { projectionInstrument } from "./camera-plate.mjs";
import { graph } from "./atlas.mjs";
import { inline, display } from "./math.mjs";

export function lab() {
  return `<section id="lab" class="lab-section"><div class="wrap"><div class="section-title"><h2>Mathematics</h2></div>
  <div class="lab-layout"><div class="lab-text"><div class="lab-tabs" aria-label="Choose a study"><button data-study="projection" aria-pressed="true">Projection</button><button data-study="records" aria-pressed="false">Records</button></div>
  <div id="lab-description"><h3>A camera in three coordinates.</h3><p>A circular cross-section of the torus appears to change shape as it turns. A point at depth ${inline`z`} is projected onto the image plane at focal length ${inline`f`} by</p>
  <div class="equation">${display`x' = \frac{fx}{z},\ y' = \frac{fy}{z}.`}</div></div>
  <template id="records-description"><h3>Simultaneous records.</h3><p>Draw points independently and uniformly from the ${inline`d`}-dimensional unit cube. Let ${inline`R_n`} count the draws among the first ${inline`n`} that exceed all earlier draws in every coordinate. The first draw counts as a record.</p><div class="equation">${display`\mathbb{E}[R_n] = \sum_{k=1}^{n} \frac{1}{k^d}.`}</div></template>
  <details class="proof" id="proof-projection"><summary>Read the derivation</summary><p>Place the camera at the origin and the image plane at ${inline`z=f>0`}. For a point ${inline`P=(x,y,z)`} in front of the camera, its ray consists of points ${inline`\lambda P`} with ${inline`\lambda\geq 0`}. At the image plane, ${inline`\lambda z=f`}. Multiplying the first two coordinates of ${inline`P`} by ${inline`\lambda=\frac{f}{z}`} gives the image coordinates above. At ${inline`z=0`} the projection is undefined.</p></details>
  <details class="proof" id="proof-records" hidden><summary>Read the proof</summary><p>In any one coordinate, the first ${inline`k`} observations are independent and identically distributed. Their continuous distribution rules out ties with probability one. By symmetry, each observation has probability ${inline`\frac{1}{k}`} of being the largest.</p><p>The ${inline`d`} coordinate sequences are independent, so draw ${inline`k`} sets a simultaneous record with probability ${inline`k^{-d}`}. Each such draw contributes one to ${inline`R_n`}. Linearity of expectation gives the sum above.</p></details></div>
  <div class="lab-instrument"><div class="instrument-head"><span id="plot-name">Perspective projection</span>${icon("mesh")}</div><img class="torus-poster" id="torus-poster" src="/media/plots/projection.svg" width="520" height="285" alt="Perspective wireframe of a torus" loading="lazy" decoding="async"><svg id="lab-plot" viewBox="0 0 520 285" role="img" aria-label="Perspective wireframe of a torus" hidden></svg><div id="lab-controls" class="lab-controls"><label for="focal">Focal length <output id="focal-val">2.1</output><input type="range" id="focal" min="1.2" max="2.7" value="2.1" step=".1"></label><label for="turn">Rotation <output id="turn-val">−23°</output><input type="range" id="turn" min="-80" max="80" value="-23" step="1"></label></div></div></div>
  <div class="math-supplement"><details class="camera-derivation"><summary>Perspective in two views</summary><div class="math-camera-layout"><div class="camera-derivation-body" id="print-construction" tabindex="-1"><h3>Why the far edge narrows.</h3><p>Tilt a flat calibration print about its vertical center. In the camera view, the circle becomes an ellipse. In the top view, the two rays show exactly where the edges project onto the image plane.</p><p>Place the eye at the origin and the center of the print at depth ${inline`d`}. A turn through ${inline`\theta`} sends a point ${inline`(u,v)`} on the sheet to depth ${inline`d+u\sin\theta`}. At focal length ${inline`f`}, its image is</p><div class="camera-equation">${display`(x',y') = \frac{f}{d+u\sin\theta}\,(u\cos\theta,v).`}</div><p>The scale factor decreases with depth. Two edges of equal height acquire different heights in the image.</p><div class="camera-note-links"><a href="/source/camera.ts">Read the projection source</a><a href="#overview">Return to the portrait</a></div></div>${projectionInstrument()}</div></details>${topologyStudy()}</div></div></section>`;
}
function profile() {
  return `<section id="profile" class="profile-section" aria-labelledby="experience-title">
  <div class="wrap profile-grid">
    <div class="bio">
      <h2 id="experience-title">Experience</h2>
      <p class="toolkit">I build search tools in TypeScript and Python, write desktop apps in Java and C++, and test services on Kubernetes.</p>
      <div class="actions"><a class="text-link" href="/resume/">Read résumé</a><a class="text-link" href="${resumePath}" download>${icon("download")}Download résumé</a></div>
    </div>
    <div class="profile-history">
    <ol class="timeline" aria-label="Experience and education">
      <li><span class="timeline-date">2026</span><div><h3>SAP Labs Bulgaria</h3><span>Business Network Intern – Solution Support Associate</span><p>Worked with cXML documents and Jira during SAP Business Network support training and became familiar with SAP Joule.</p></div></li>
      <li><span class="timeline-date">2023–2026</span><div><h3>Geometry Teaching Assistant</h3><span>Sofia University · Faculty of Mathematics and Informatics</span><p>Taught projective geometry and built interactive materials for geometric constructions and proofs.</p></div></li>
      <li><span class="timeline-date">2022–present</span><div><h3>BSc in Software Engineering</h3><span>Sofia University “St. Kliment Ohridski”</span></div></li>
      <li><span class="timeline-date">2020–2026</span><div><h3>Landika Ltd.</h3><span>Landscape architecture &amp; project management</span><p>Translated client and contractor decisions into 2D and 3D AutoCAD drawings.</p></div></li>
    </ol>
    <ul class="profile-academic" aria-label="Academic contributions and recognition">
      <li><h3>Editorial Board Member</h3><p><cite>Mathematics Plus</cite></p><p>${editorialBoardDescription}</p></li>
      <li><h3>Medalist</h3><p>Bulgarian National Mathematical Olympiad</p><a href="/engineering/precision/">Explore a geometric edge case</a></li>
    </ul>
    </div>
    <div class="profile-evidence">
      <h3 id="profile-languages">Spoken languages</h3>
      <dl class="profile-languages" aria-labelledby="profile-languages">${languageRows}</dl>
    </div>
  </div></section>`;
}
function notebook() {
  const chapters = [
    [
      "bench",
      "Engineering lab",
      "Who gets the last seat when two requests arrive together?",
      engineeringBench,
    ],
    [
      "map",
      "Technical map",
      "Follow an API request or see how AccentMirror tracks your pitch.",
      graph,
    ],
    [
      "lab",
      "Mathematics",
      "Why does a tilted circle look like an ellipse on camera?",
      lab,
    ],
  ];
  return `<section class="notebook" id="notebook" aria-labelledby="notebook-title"><div class="wrap"><h2 id="notebook-title">Technical notebook</h2></div>
    ${chapters.map(([key, title, description, render]) => `<details data-notebook="${key}"><summary><span class="wrap notebook-row"><strong>${title}</strong><span>${description}</span><i aria-hidden="true"></i></span></summary>${render()}</details>`).join("")}</section>`;
}
export function home() {
  return page({
    title:
      "Nikola Topalov — Software Engineering, Search & Distributed Systems",
    description:
      "Nikola Topalov, software engineering student at Sofia University and former SAP intern. Explore my work in search, distributed systems and computational geometry.",
    active: "Overview",
    body: `<main id="main">${opening()}${workIndex()}${profile()}${notebook()}</main>`,
  });
}
