import { inline } from "./math.mjs";
import { readFileSync } from "node:fs";
const data = JSON.parse(
  readFileSync(
    new URL("../public/downloads/eventy-batch-results.json", import.meta.url),
    "utf8",
  ),
);
const ratio = (i) => data.medianNs.original[i] / data.medianNs.patched[i];
const milliseconds = (ns) =>
  Number((ns / 1e6).toFixed(ns < 1e6 ? 3 : 2)).toString();
export const benchmarkHighlight = {
  original: milliseconds(data.medianNs.original[2]),
  patched: milliseconds(data.medianNs.patched[2]),
  size: data.sizes[2].toLocaleString("en-US"),
  patchedPercent: 100 / ratio(2),
};
export function benchmarkPanel() {
  const entries = data.sizes
    .map((size, i) => {
      const original = data.medianNs.original[i],
        patched = data.medianNs.patched[i],
        unit = original >= 1e6 ? "ms" : "µs",
        divisor = unit === "ms" ? 1e6 : 1000;
      const label = (ns) =>
        Number((ns / divisor).toFixed(3)).toLocaleString("en-US", {
          maximumFractionDigits: 3,
        }) +
        " " +
        unit;
      return `<figure data-workload="${i}" class="time-chart"><figcaption>${size.toLocaleString("en-US")} requested seats · ${size.toLocaleString("en-US")} occupied</figcaption><div class="time-value"><span>Original scan</span><strong>${label(original)}</strong></div><div class="time-track" aria-hidden="true"><i></i></div><div class="time-value"><span>Sort and search</span><strong>${label(patched)}</strong></div><div class="time-track fixed" aria-hidden="true"><i style="width:${((100 * patched) / original).toFixed(3)}%"></i></div><p><strong>${ratio(i).toFixed(1)}×</strong> speedup in this workload</p></figure>`;
    })
    .join("");
  return `<section class="case-section perf-section" id="performance"><p class="eyebrow"><span></span>C++ performance study</p><div class="perf-layout"><div><h2>One sort, <em>fewer scans.</em></h2><p class="section-copy">The original validator scanned two lists for every requested seat. Eventy now sorts a copy of the request, checks adjacent entries for duplicates and uses binary search to find occupied seats. Tickets keep the original seat order.</p><p class="perf-complexity">For ${inline`b`} requested and ${inline`m`} occupied seats, the worst-case work on a valid batch falls from ${inline`O(mb+b^2)`} to ${inline`O\bigl((m+b)\log b\bigr)`} for ${inline`b \ge 2`}. A one-seat request keeps the direct lookup.</p></div><fieldset class="benchmark-box"><legend>Compare batch sizes</legend>${data.sizes.map((s, i) => `<input class="size-radio" type="radio" name="workload" id="batch-${i}" value="${s}" ${i === 2 ? "checked" : ""}><label for="batch-${i}">${s.toLocaleString("en-US")}</label>`).join("")}<div class="time-charts">${entries}</div></fieldset></div>
  <div class="perf-provenance"><p>I ran the same benchmark on two unmodified GitHub revisions. Version ${data.revisions.original.slice(0, 7)} scans each request. Version ${data.revisions.patched.slice(0, 7)} sorts and searches.</p><p>Measured on ${data.architecture} with ${data.compiler} at <code>-O2</code>. Each figure is the median of three process medians, with eleven timed samples per process. All-free batches use the same seeded order in both builds. A separate set-based oracle checked 2,000 batches on each version, including inventory after rejection.</p><div><a class="text-link" href="/downloads/SeatingPlan.cpp" download>Download SeatingPlan.cpp</a><a class="text-link" href="/downloads/eventy-batch-benchmark.cpp" download>Benchmark source</a><a class="text-link" href="/downloads/eventy-batch-results.json" download>Raw timings</a></div></div></section>`;
}
