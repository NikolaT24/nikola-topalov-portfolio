import { nodeSpeech } from "./notation.ts";
import {
  cycleExperiment,
  type CycleExperiment,
  type CycleFrame,
  type CycleRun,
} from "./cycle.ts";

export type CycleMethod = "floyd" | "brent";
const methodName = { floyd: "Floyd", brent: "Brent" };
export const walkingRule = {
  floyd:
    "Fast takes two links for each slow step. Once both are inside the loop, their gap changes by one each round.",
  brent:
    "The runner takes one link per step. Its checkpoint stays put for windows of 1, 2, 4 and then 8 steps, doubling until the runner returns or reaches null.",
};
function addressMath(id: number | null, typesetNodes: readonly string[]) {
  return id === null ? "null" : typesetNodes[id];
}

export function tailLink(
  experiment: CycleExperiment,
  typesetNodes: readonly string[],
) {
  const tail = experiment.nodes[experiment.nodes.length - 1];
  return `${typesetNodes[tail.id]}.next = ${addressMath(tail.next, typesetNodes)}`;
}

function lastDetectionFrame(
  run: CycleRun,
  matches: (frame: CycleFrame) => boolean,
) {
  for (let i = run.frames.length - 1; i >= 0; i--) {
    const frame = run.frames[i];
    if (frame.phase === "detect" && matches(frame)) return frame;
  }
}

export function detectFrame(run: CycleRun, reads: number) {
  return lastDetectionFrame(run, (frame) => frame.reads <= reads)!;
}

export function meeting(experiment: CycleExperiment) {
  return experiment.floyd.entry === null
    ? null
    : detectFrame(experiment.floyd, experiment.floyd.detectionReads).first;
}

export function addressOptions(
  count: number,
  selected: number | null,
  prediction = false,
  typesetNodes: readonly string[] = [],
) {
  const options = Array.from({ length: count }, (_, i) => {
    const text = "𝑛" + "₀₁₂₃₄₅₆₇₈"[i];
    const label = typesetNodes[i]
      ? `<span aria-hidden="true">${typesetNodes[i]}</span><span class="sr">${nodeSpeech(i)}</span>`
      : text;
    return `<option value="${i}"${!prediction && selected === i ? " selected" : ""}>${label}</option>`;
  }).join("");
  return (
    (prediction ? '<option value="" selected>Choose an address</option>' : "") +
    options +
    `<option value="null"${!prediction && selected === null ? " selected" : ""}>${prediction ? "No meeting" : "null · open chain"}</option>`
  );
}

interface Point {
  x: number;
  y: number;
}
const center = { x: 178, y: 154 };
const radius = 115;
const polar = (angle: number, r = radius): Point => ({
  x: center.x + r * Math.cos(angle),
  y: center.y + r * Math.sin(angle),
});
const coords = (p: Point) => p.x.toFixed(2) + " " + p.y.toFixed(2);

function route(from: number, to: number | null, count: number) {
  const increment = (2 * Math.PI) / count;
  const angle = -Math.PI / 2 + from * increment;
  const target = to === null ? 0 : -Math.PI / 2 + to * increment;
  const clearance = 0.225;
  if (to === null) {
    return `M${coords(polar(angle, radius - 25))} L${coords(polar(angle, 32))}`;
  }
  if (from === to) {
    const start = polar(angle - 0.15, radius + 16);
    const end = polar(angle + 0.15, radius + 16);
    return `M${coords(start)} C${coords(polar(angle - 0.25, radius + 47))} ${coords(polar(angle + 0.25, radius + 47))} ${coords(end)}`;
  }
  if ((from + 1) % count === to) {
    return `M${coords(polar(angle + clearance))} A${radius} ${radius} 0 0 1 ${coords(polar(angle + increment - clearance))}`;
  }
  // An inward chord makes the tail's back-link distinct from the ordinary successor arcs.
  const start = polar(angle, radius - 25);
  const end = polar(target, radius - 25);
  return `M${coords(start)} Q${coords(center)} ${coords(end)}`;
}

function registers(method: CycleMethod) {
  return method === "floyd" ? ["Slow", "Fast"] : ["Checkpoint", "Runner"];
}

export function cycleDiagram(
  experiment: CycleExperiment,
  method: CycleMethod,
  reads: number,
  typesetNodes: readonly string[],
) {
  const { nodes } = experiment;
  const run = experiment[method];
  const frame = detectFrame(run, reads);
  const lastEdge = lastDetectionFrame(
    run,
    (f) => f.reads === frame.reads && f.edge !== null,
  )?.edge;
  const join = nodes[nodes.length - 1].next;
  const edges = nodes
    .map(({ id, next }) => {
      const active = id === lastEdge?.from;
      const tail = id === nodes.length - 1;
      const color = active ? "hot" : tail ? "tail" : "base";
      return `<path class="cy-edge cy-edge-${color}" marker-end="url(#cy-point-${color})" d="${route(id, next, nodes.length)}"/>`;
    })
    .join("");
  const cells = nodes
    .map((n) => {
      const { x, y } = polar(
        -Math.PI / 2 + (n.id * 2 * Math.PI) / nodes.length,
      );
      const first = n.id === frame.first;
      const second = n.id === frame.second;
      return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})" class="cy-cell${second ? " cy-second" : ""}">
      ${first ? '<circle r="24" class="cy-ring"/>' : ""}
      <circle r="19.7" class="cy-disc"/>
      <foreignObject x="-19" y="-17" width="38" height="21"><div xmlns="http://www.w3.org/1999/xhtml" class="cy-address">${typesetNodes[n.id]}</div></foreignObject>
      <text y="13" class="cy-payload">${n.value}</text></g>`;
    })
    .join("");
  const [a, b] = registers(method);
  const title = `${methodName[method]} after ${frame.reads} link reads. ${a} at ${nodeSpeech(frame.first)}. ${b} at ${nodeSpeech(frame.second)}. ${nodeSpeech(nodes.length - 1)} points to ${nodeSpeech(join)}.`;
  const defs = ["base", "tail", "hot"]
    .map(
      (c) =>
        `<marker id="cy-point-${c}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path class="cy-arrow-${c}" d="M0 0 8 4 0 8z"/></marker>`,
    )
    .join("");
  return `<svg viewBox="0 0 356 308" role="img" aria-label="${title}"><defs>${defs}</defs>${edges}${join === null ? '<text x="178" y="158" class="cy-null">null</text>' : ""}${cells}</svg>`;
}

export function registerKey(
  experiment: CycleExperiment,
  method: CycleMethod,
  reads: number,
  typesetNodes: readonly string[],
) {
  const frame = detectFrame(experiment[method], reads);
  const labels = registers(method);
  return `<span><i class="cy-key-ring"></i>${labels[0]} <b>${addressMath(frame.first, typesetNodes)}</b></span><span><i class="cy-key-fill"></i>${labels[1]} <b>${addressMath(frame.second, typesetNodes)}</b></span>`;
}

export function resultMarkup(
  experiment: CycleExperiment,
  typesetNodes: readonly string[],
) {
  const { floyd, brent } = experiment;
  const comparison = `Floyd uses ${floyd.detectionReads} link reads and Brent uses ${brent.detectionReads}.`;
  if (floyd.entry === null)
    return `Both reach null. ${comparison} The list has no cycle.`;
  const period = floyd.period;
  return `Floyd first meets at ${addressMath(meeting(experiment), typesetNodes)}. The cycle starts at ${addressMath(floyd.entry, typesetNodes)} and spans ${period} ${period === 1 ? "node" : "nodes"}. ${comparison}`;
}

export function recoveryText(experiment: CycleExperiment) {
  const { floyd, brent } = experiment;
  return floyd.entry === null
    ? "Neither algorithm needs a recovery pass on an open chain."
    : `Recovering the entry and period costs a further ${floyd.recoveryReads} reads for Floyd and ${brent.recoveryReads} for Brent. The detection counters above exclude these reads.`;
}

export function cycleSection(typesetNodes: readonly string[]) {
  const experiment = cycleExperiment();
  const max = Math.max(
    experiment.floyd.detectionReads,
    experiment.brent.detectionReads,
  );
  return `<section class="cycle-lab" id="cycle" aria-labelledby="cy-title"><div class="wrap">
    <div class="cy-heading"><div><p class="cy-kicker">Linked lists · Cycle detection</p><h2 id="cy-title">Catch the <em>loop.</em></h2></div>
    <p>A single link can send a traversal back to an address it has already visited. Give Floyd and Brent the same list and count the reads each needs to discover the loop.</p></div>
    <div class="cy-layout"><div class="cy-controls">
      <fieldset class="cy-fields js-only"><legend>Wire the list</legend><div class="cy-setting"><label for="cy-count">Node count</label><select id="cy-count">${[3, 4, 5, 6, 7, 8, 9].map((n) => `<option value="${n}"${n === 8 ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="cy-setting"><label for="cy-join">Tail points to</label><select id="cy-join">${addressOptions(8, 3)}</select></div></fieldset>
      <div class="cy-predict js-only"><h3>Predict the meeting</h3><label for="cy-guess">After they leave the head, where will Floyd’s slow and fast pointers first finish a round together?</label>
      <select id="cy-guess">${addressOptions(8, null, true)}</select><button id="cy-check" type="button" disabled>Check prediction</button><p id="cy-feedback" role="status"></p></div>
      <details class="cy-results"><summary>Read the detection results</summary><p data-cy-result>${resultMarkup(experiment, typesetNodes)}</p><p data-cy-recovery>${recoveryText(experiment)}</p></details>
      <a class="cy-source" href="/source/cycle.ts">Inspect the TypeScript</a>
    </div>
    <div class="cy-instrument" role="group" aria-label="Cycle detector comparison"><div class="cy-top"><h3>Memory trace</h3><div class="cy-tabs js-only" role="group" aria-label="Algorithm to inspect"><button aria-pressed="true" data-cy-method="floyd" type="button">Floyd</button><button aria-pressed="false" data-cy-method="brent" type="button">Brent</button></div></div>
      <div class="cy-stage"><div class="cy-map-area"><div data-cy-map>${cycleDiagram(experiment, "floyd", 0, typesetNodes)}</div><p class="cy-caption">Address above, stored value below. <span data-cy-tail>${tailLink(experiment, typesetNodes)}</span></p></div>
      <div class="cy-stat-panel"><h4>Detection cost</h4>${(["floyd", "brent"] as const).map((method) => `<div class="cy-meter-row"><div><span>${methodName[method]}</span><strong data-cy-total="${method}">0</strong><small>reads</small></div><progress data-cy-meter="${method}" aria-label="${methodName[method]} link reads" max="${max}" value="0"></progress></div>`).join("")}
      <p class="cy-cost-note">Each read follows one <code>next</code> link. The counters stop at detection.</p>
      <div class="cy-focus"><div class="cy-registers" data-cy-registers>${registerKey(experiment, "floyd", 0, typesetNodes)}</div><p data-cy-action>Set both pointers to the head.</p><p data-cy-rule>${walkingRule.floyd}</p></div></div></div>
      <div class="cy-timeline js-only"><div class="cy-scrub"><label for="cy-read">Read <b data-cy-step>0 / ${max}</b></label><input id="cy-read" type="range" min="0" max="${max}" value="0" aria-valuetext="0 of ${max} link reads"></div>
      <div class="cy-steps"><button data-cy-next type="button">Next read</button><button data-cy-end type="button">Run to detection</button></div></div></div></div>
  </div></section>`;
}
