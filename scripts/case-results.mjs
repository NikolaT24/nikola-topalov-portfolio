import { readFileSync } from "node:fs";
import { replayRetry, retryFixture } from "../src/retry.ts";
import { initialRetryScenario } from "../src/retry-study.ts";
import { verification } from "./evidence.mjs";
import forecast from "./forecast-results.json" with { type: "json" };

const timing = JSON.parse(
  readFileSync(
    new URL("../public/downloads/eventy-batch-results.json", import.meta.url),
    "utf8",
  ),
);

function sheet({ title, context, content, href, action }) {
  return `<figure class="case-result">
    <figcaption class="case-result-head"><span>${title}</span><span>${context}</span></figcaption>
    <div class="case-result-body">${content}</div>
    <a class="case-result-link" href="${href}">${action}</a>
  </figure>`;
}

function benchmark() {
  const x = [49, 213, 378];
  // Each tick is one decade. Plot the measured medians in microseconds.
  const y = (ns) => (121 - 23 * Math.log10(ns / 1000)).toFixed(2);
  const series = ([name, values]) => {
    const points = values.map((value, i) => `${x[i]},${y(value)}`).join(" ");
    const markers = values
      .map((value, i) =>
        name === "original"
          ? `<rect x="${x[i] - 3.2}" y="${Number(y(value)) - 3.2}" width="6.4" height="6.4"/>`
          : `<circle cx="${x[i]}" cy="${y(value)}" r="3.6"/>`,
      )
      .join("");
    return `<g class="timing-${name}"><polyline points="${points}"/>${markers}</g>`;
  };
  const max = timing.sizes.length - 1;
  const speedup = (
    timing.medianNs.original[max] / timing.medianNs.patched[max]
  ).toFixed(1);
  return sheet({
    title: "Batch validation",
    context: "Native C++",
    content: `<div class="case-reading"><strong>${speedup}×</strong><span>faster on a batch of<br>${timing.sizes[max].toLocaleString("en-US")} free seats</span></div>
      <svg class="case-timing" aria-hidden="true" viewBox="0 0 416 153">
        <g class="timing-guides">${["1 µs", "10 µs", "100 µs", "1 ms", "10 ms"].map((unit, i) => `<path d="M47 ${121 - i * 23}H382"/><text x="39" y="${124 - i * 23}" text-anchor="end">${unit}</text>`).join("")}</g>
        ${Object.entries(timing.medianNs).map(series).join("")}
        <g class="timing-guides">${timing.sizes.map((size, i) => `<text x="${x[i]}" y="145" text-anchor="middle">${size.toLocaleString("en-US")}</text>`).join("")}</g>
      </svg><p class="case-key"><span class="key-original">Original</span><span class="key-patched">Sort and search</span><span>Seats per batch</span></p>`,
    href: "#performance",
    action: "Inspect the measured timings",
  });
}

function geometry() {
  const [inside, , corner] = verification["geometry-engine"].rows;
  function drawing(row, moved) {
    const [, vertices, area, perimeter] = row;
    const shape = moved ? "M48 120V24H176V120Z" : "M48 120V24L176 120Z";
    const dot = moved ? 'cx="176" cy="24"' : 'cx="80" cy="88"';
    return `<div class="hull-position">
      <svg class="case-triangle" viewBox="0 0 395 155" aria-hidden="true">
        <defs><pattern id="triangle-grid-${area}" width="32" height="32" x="48" y="24" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="currentColor" stroke-opacity=".14"/></pattern></defs>
        <rect x="10" y="5" width="376" height="143" fill="url(#triangle-grid-${area})"/>
        <path d="${shape}" fill="currentColor" fill-opacity=".09" stroke="currentColor" stroke-width="2"/>
        <path d="M48 111h9v9" fill="none" stroke="currentColor"/>
        <g fill="currentColor"><circle cx="48" cy="24" r="3.3"/><circle cx="48" cy="120" r="3.3"/><circle cx="176" cy="120" r="3.3"/></g>
        <circle ${dot} r="6" fill="#ffb28e" stroke="#192127" stroke-width="1.8"/>
        <g fill="currentColor" font-size="13"><text x="32" y="77">3</text><text x="108" y="140">4</text></g>
        <g fill="currentColor"><text class="area-value" x="216" y="94">${area}</text><text x="216" y="117" font-size="12">square units</text></g>
      </svg>
      <div class="case-result-lines">
        <p><span>Fourth point</span><strong translate="no">${moved ? "(4, 3)" : "(1, 1)"}</strong></p>
        <p><span>Vertices</span><strong>${vertices}</strong></p>
        <p class="sr"><span>Area</span><strong>${area}</strong></p>
        <p><span>Perimeter</span><strong>${perimeter}</strong></p>
      </div>
    </div>`;
  }
  return sheet({
    title: "Four points, two shapes",
    context: "Java 17",
    content: `<div id="hull-example">
      <input type="checkbox" id="move-corner" aria-controls="hull-measurements">
      <label for="move-corner">Move the point to (4, 3)</label>
      <div id="hull-measurements" aria-live="polite" aria-atomic="true">${drawing(inside, false)}${drawing(corner, true)}</div>
    </div>`,
    href: "#case-evidence",
    action: "Compare the Java results",
  });
}

function procurement() {
  const { plain, keyed } = replayRetry(initialRetryScenario).at(-1);
  return sheet({
    title: "Order ledger after one retry",
    context: "Simulated purchase",
    content: `<div class="case-reading"><strong>${retryFixture.originalQuantity}</strong><span>units requested</span></div>
      <table class="case-ledger"><caption class="sr">Order ledger after one retry</caption>
      <thead><tr><th scope="col">Retry policy</th><th scope="col">Orders saved</th><th scope="col">Units ordered</th></tr></thead>
      <tbody><tr><th scope="row">Without a key</th><td>${plain.orders.length}</td><td class="ledger-diff">${plain.totalUnits}</td></tr>
      <tr><th scope="row">Same key</th><td>${keyed.orders.length}</td><td>${keyed.totalUnits}</td></tr></tbody></table>`,
    href: "#lost-reply",
    action: "Replay the lost reply",
  });
}

function mining() {
  const { frequency, model, recency } = forecast.test.metrics;
  const rankings = [
    ["Purchase frequency", frequency],
    ["Gradient boosting", model],
    ["Recency", recency],
  ];
  const best = (key) => Math.max(...rankings.map(([, metric]) => metric[key]));
  const rows = rankings
    .map(
      ([name, metric]) =>
        `<tr><th scope="row">${name}</th><td${metric.roc_auc === best("roc_auc") ? ' class="ledger-diff"' : ""}>${metric.roc_auc.toFixed(3)}</td><td${metric.hits === best("hits") ? ' class="ledger-diff"' : ""}>${metric.hits}</td></tr>`,
    )
    .join("");
  return sheet({
    title: "Repeat purchases",
    context: "UCI Online Retail",
    content: `<div class="case-reading"><strong>${model.reviewed}</strong><span>customers per list</span></div>
      <table class="case-ledger"><caption class="sr">Repeat purchases</caption>
      <thead><tr><th scope="col">Ranking</th><th scope="col">ROC AUC</th><th scope="col">Hits</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p class="fold-caption">A hit is a customer who bought again within 30 days.</p>`,
    href: "#case-evidence",
    action: "Change the list size",
  });
}

const sheets = {
  "geometry-engine": geometry,
  eventy: benchmark,
  "procurement-workbench": procurement,
  "data-mining": mining,
};
export function caseResult(id) {
  return sheets[id]();
}
