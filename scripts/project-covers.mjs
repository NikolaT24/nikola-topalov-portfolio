import { readFileSync } from "node:fs";
import { evidenceSources } from "../src/evidence/model.ts";
import { initialBookedSeats } from "../src/domain.ts";
import { replayRetry, retryFixture } from "../src/retry.ts";
import { benchmarkHighlight } from "./eventy-benchmark.mjs";
import forecast from "./forecast-results.json" with { type: "json" };

const mono = "'Courier New',monospace";
const sans = "Arial,Helvetica,sans-serif";
const serif = "Georgia,'Times New Roman',serif";
export const coverDescriptions = {
  parallax:
    "During one write, A sees a new star. After A finishes, B reads the old sky without it.",
  keyframe:
    "At tick 4, every pod has file v2. Processes A and B have loaded v2. Process C still uses v1.",
  "paper-trail":
    "Invoice INV-204 bills for fourteen units. Signed receipt GR-118 records twelve for the same order. Two outlined boxes mark the €49 discrepancy.",
  "geometry-engine":
    "The point (1, 1) lies inside a right triangle with legs 3 and 4. The convex hull has three vertices and area 6.",
  eventy:
    "A request for A1 and C3 fails because C3 is occupied. A1 stays free. A separate local benchmark compares two validators for a batch of 4,096 seats.",
  "procurement-workbench":
    "After a lost reply, retrying a 12-unit order creates two orders without a key. Reusing the key returns the original order and leaves 12 units on the ledger.",
  "data-mining":
    "Each list includes 511 customers. Purchase frequency identifies 396 repeat buyers, gradient boosting 375 and recency 282.",
};
function plate(id, title, paper, ink, drawing) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560" role="img" aria-labelledby="${id}-title ${id}-description"><title id="${id}-title">${title}</title><desc id="${id}-description">${coverDescriptions[id]}</desc><rect width="900" height="560" fill="${paper}"/><g fill="${ink}" font-family="${sans}">${drawing}</g></svg>`;
}
function label(x, y, value, size = 21, align = "start") {
  return `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}">${value}</text>`;
}

function paperTrail() {
  const invoice = evidenceSources.find((record) => record.id === "INV-204");
  const receipt = evidenceSources.find((record) => record.id === "GR-118");
  const billed = invoice.line.quantity;
  const received = receipt.line.quantity;
  const difference = ((billed - received) * invoice.line.unitPriceMinor) / 100;
  const first = 70;
  const step = 58;
  const cartons = Array.from({ length: billed }, (_, index) => {
    const missing = index >= received;
    return `<g transform="translate(${first + index * step} 347)" data-received="${!missing}" stroke-linejoin="round"><path d="M0 -23 23 -11 23 14 0 27 -23 14 -23 -11Z" fill="${missing ? "none" : "#c0adcb"}" stroke="${missing ? "#ffcc8f" : "#e4dbe9"}" stroke-width="1.8"${missing ? ' stroke-dasharray="4 3"' : ""}/>${missing ? "" : '<path d="M-23 -11 0 1 23 -11M0 1v26" fill="none" stroke="#382f40" stroke-width="1.5"/><path d="m-11 -17 23 12v8L7 6v-8l-24-12Z" fill="#53465c"/>'}</g>`;
  }).join("");
  const firstMissing = first + received * step - 23;
  const last = first + (billed - 1) * step + 23;
  return plate(
    "paper-trail",
    "The disputed delivery",
    "#28252f",
    "#f9f2e9",
    `${label(42, 57, "Paper Trail", 27)}<g font-family="${mono}">${label(857, 56, invoice.orderId, 19, "end")}</g>
    <path d="M42 78h816M42 482h816" stroke="#79717e"/>
    <g font-family="${mono}" fill="#d5c8da">${label(45, 133, invoice.id, 21)}${label(449, 133, receipt.id, 21)}</g>
    <path d="M407 111v163" stroke="#79717e"/>
    <text x="35" y="249" font-family="${serif}" font-size="128">${billed}</text>${label(207, 239, "Billed", 32)}
    <text x="439" y="249" font-family="${serif}" font-size="128">${received}</text>${label(608, 239, "Received", 32)}
    ${cartons}
    <path d="M${firstMissing} 392v7H${last}v-7" stroke="#ffcc8f" stroke-width="1.6" fill="none"/>
    <text x="${(firstMissing + last) / 2}" y="446" text-anchor="middle" fill="#ffcc8f" font-family="${serif}" font-size="48">€${difference}</text>
    ${label(42, 526, "Signed warehouse receipt", 21)}<g font-family="${mono}">${label(857, 526, receipt.at.slice(11, 16) + " UTC", 19, "end")}</g>`,
  );
}

function geometry() {
  // The fourth point (1, 1) lies strictly inside the hull.
  const grid = [];
  for (let x = 119; x <= 519; x += 100) grid.push(`M${x} 131v300`);
  for (let y = 131; y <= 431; y += 100) grid.push(`M119 ${y}h400`);
  return plate(
    "geometry-engine",
    "Convex hull of four points",
    "#f7d8c6",
    "#42282b",
    `<defs><pattern id="triangle-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(36)"><path d="M0 0v10" stroke="#985f4c" stroke-width="1"/></pattern></defs>
    ${label(42, 57, "Geometry Engine", 27)}<g font-family="${mono}">${label(857, 56, "GeometryAlgorithms.java", 18, "end")}</g>
    <path d="M42 78h816M42 482h816" stroke="#8b6254"/>
    <path d="M119 131h400v300Z" fill="url(#triangle-hatch)"/>
    <path d="M119 131v300h400Z" fill="#ecaa91"/>
    <path d="${grid.join("")}" fill="none" stroke="#986e62" stroke-width="1.2"/>
    <path d="M119 131v300h400Z" fill="none" stroke="#42282b" stroke-width="5"/>
    <path d="M119 410h21v21" fill="none" stroke="#42282b" stroke-width="2.8"/>
    <g fill="#fff5e8" stroke="#42282b" stroke-width="3"><circle cx="119" cy="131" r="6"/><circle cx="119" cy="431" r="6"/><circle cx="519" cy="431" r="6"/></g>
    <circle cx="219" cy="331" r="9" fill="#5b3e73" stroke="#fff5e8" stroke-width="3"/>
    <text x="234" y="356" font-family="${mono}" font-size="19">(1,1)</text>
    <g font-family="${serif}" font-size="35" font-style="italic" text-anchor="middle"><text x="88" y="294">3</text><text x="319" y="467">4</text><text x="333" y="275">5</text></g>
    <g transform="translate(605 0)">${label(0, 177, "Area", 27)}
      <text x="-5" y="333" font-family="${serif}" font-size="160">6</text>
      ${label(0, 372, "square units", 23)}</g>
    <g font-family="${mono}">${label(42, 526, "(0,0)   (4,0)   (0,3)", 19)}${label(857, 526, "36 / 36 JUnit", 19, "end")}</g>`,
  );
}

function eventy() {
  // The marked request and occupied seats use the browser's four-row seating fixture.
  const seats = [];
  for (const [row, letter] of ["A", "B", "C", "D"].entries()) {
    for (let column = 0; column < 6; column++) {
      const id = letter + (column + 1);
      const booked = initialBookedSeats.includes(id);
      const x = 84 + column * 55;
      const y = 195 + row * 54;
      const requested = id === "A1" || id === "C3";
      seats.push(
        `<g transform="translate(${x} ${y})" data-seat="${id}" data-occupied="${booked}"><rect x="-18" y="-16" width="36" height="30" rx="6" fill="${booked ? "#332d57" : "#f0ebff"}" stroke="#332d57" stroke-width="${requested ? 3.2 : 1.4}"/><path d="M-21 1v12q0 6 6 6h30q6 0 6-6V1" fill="none" stroke="#332d57" stroke-width="2"/>${booked ? '<path d="m-4-6 8 8m-8 0 8-8" stroke="#faf7ff" stroke-width="2"/>' : ""}${requested ? '<rect x="-24" y="-22" width="48" height="47" rx="9" stroke="#40356b" stroke-width="1.6" stroke-dasharray="3 3" fill="none"/>' : ""}</g>`,
      );
    }
  }
  return plate(
    "eventy",
    "All seats or none",
    "#d9d4f1",
    "#2e2947",
    `${label(42, 57, "Eventy", 27)}<g font-family="${mono}">${label(857, 56, "C++23", 18, "end")}</g>
    <path d="M42 78h816M42 482h816M449 109v337" stroke="#827ba0"/>
    ${label(42, 133, "A1 + C3", 38)}<g font-family="${mono}">${["A", "B", "C", "D"].map((letter, i) => label(47, 199 + i * 54, letter, 17, "middle")).join("")}${[1, 2, 3, 4, 5, 6].map((n, i) => label(84 + i * 55, 164, n, 14, "middle")).join("")}</g>
    ${seats.join("")}${label(42, 432, "C3 occupied. A1 stays free.", 22)}
    ${label(485, 133, "4,096-seat benchmark", 26)}
    ${label(485, 192, "Repeated scans", 20)}<text x="482" y="260" font-family="${serif}" font-size="67">${benchmarkHighlight.original} ms</text>
    <path d="M485 279h343" stroke="#80759e" stroke-width="6"/>
    ${label(485, 340, "Sort and search", 20)}<text x="482" y="407" font-family="${serif}" font-size="67">${benchmarkHighlight.patched} ms</text>
    <path d="M485 426h${((343 * benchmarkHighlight.patchedPercent) / 100).toFixed(2)}" stroke="#332d57" stroke-width="6"/>
    <g font-family="${mono}">${label(42, 526, "Group reservation", 18)}${label(857, 526, "Local median · GCC 14.2", 18, "end")}</g>`,
  );
}

function receipt(x, heading, lane, paper, ink) {
  const edge = "l-8 6 -8 -6".repeat(21);
  const items = lane.orders
    .map(
      (order, i) =>
        `<g font-family="${mono}">${label(24, 118 + i * 31, order.id, 19)}${label(311, 118 + i * 31, order.quantity, 20, "end")}</g>`,
    )
    .join("");
  return `<g transform="translate(${x} 123)"><path d="M0 0h336v320${edge}Z" fill="${paper}" stroke="${ink}" stroke-width="1.5"/><g fill="${ink}">${label(24, 43, heading, 25)}
    <path d="M24 64h288M24 169h288" fill="none" stroke="${ink}" stroke-dasharray="4 5"/>
    ${items}<text x="18" y="277" font-family="${serif}" font-size="112" letter-spacing="-6">${lane.totalUnits}</text>
    ${label(157, 276, "units", 25)}</g></g>`;
}
function procurement() {
  const result = replayRetry({ fault: "after", payload: "same" }).at(-1);
  return plate(
    "procurement-workbench",
    "One retry, two ledgers",
    "#dae7d2",
    "#213a32",
    `${label(42, 57, "Procurement Workbench", 27)}<g font-family="${mono}">${label(857, 56, retryFixture.key, 18, "end")}</g>
    <path d="M42 78h816M42 482h816" stroke="#7b9182"/>
    ${receipt(87, "Without a key", result.plain, "#faf5e8", "#263a32")}
    ${receipt(477, "Reuse the key", result.keyed, "#27493d", "#eff5df")}
    ${label(42, 526, "Reply lost after commit", 21)}
    <g font-family="${mono}">${label(857, 526, "1 retry", 18, "end")}</g>`,
  );
}

function dataMining() {
  const { frequency, model, recency } = forecast.test.metrics;
  const rows = [
    ["Purchase frequency", frequency, "#d9e7a4"],
    ["Gradient boosting", model, "#f0ba9b"],
    ["Recency", recency, "#a7cdc7"],
  ];
  // Bars share a zero baseline and end at the same review capacity.
  const bars = rows
    .map(([method, metric, color], i) => {
      const y = 165 + i * 111;
      const width = ((644 * metric.hits) / metric.reviewed).toFixed(2);
      return `${label(42, y, method, 29)}
       <rect x="42" y="${y + 20}" width="644" height="19" fill="#405f56"/>
       <rect x="42" y="${y + 20}" width="${width}" height="19" fill="${color}"/>
       <text x="857" y="${y + 37}" text-anchor="end" font-family="${serif}" fill="${color}" font-size="71">${metric.hits}</text>`;
    })
    .join("");
  return plate(
    "data-mining",
    "Repeat buyers in each list",
    "#182e29",
    "#f0f3e7",
    `${label(42, 57, "Data Mining Suite", 27)}${label(857, 56, "UCI Online Retail", 20, "end")}
    <path d="M42 78h816M42 482h816" stroke="#688479"/>
    <g font-family="${mono}" fill="#c4d7ce">${label(42, 112, model.reviewed + " customers per list", 18)}${label(857, 112, "Repeat buyers", 18, "end")}</g>
    ${bars}
    <g font-family="${mono}">${label(42, 526, forecast.test.customers.toLocaleString("en-US") + " customers", 18)}${label(857, 526, forecast.horizon_days + "-day forecast", 18, "end")}</g>`,
  );
}

const renderers = new Map([
  [
    "parallax",
    () =>
      readFileSync(
        new URL("../src/parallax/parallax.svg", import.meta.url),
        "utf8",
      ),
  ],
  [
    "keyframe",
    () =>
      readFileSync(
        new URL("../src/keyframe/keyframe.svg", import.meta.url),
        "utf8",
      ),
  ],
  ["paper-trail", paperTrail],
  ["geometry-engine", geometry],
  ["eventy", eventy],
  ["procurement-workbench", procurement],
  ["data-mining", dataMining],
]);
export function projectCover(id) {
  const render = renderers.get(id);
  if (!render) throw new RangeError(`Unknown project cover: ${id}`);
  return render();
}
