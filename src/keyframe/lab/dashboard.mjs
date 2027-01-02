import { readers } from "./experiment.mjs";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./dashboard.css", import.meta.url), "utf8");
const names = ["Reopened file", "App cache", "Environment", "subPath"];
const stages = [
  "Start",
  "Projection",
  "Cutover",
  "SIGHUP",
  "New process",
  "Final",
];
const label = (r) =>
  r.policy === "early" ? "At projection" : "After replacement";

function summary(report) {
  const count = report.totals.failures;
  return `<article><div class="eyebrow">${label(report)}${report.passed ? "" : " · Failed trial"}</div>
    <div class="count ${count ? "bad" : ""}">${count}<small> / ${report.totals.attempts} rejected</small></div>
    <p>Retired at +${report.retiredAtMs} ms · ${report.totals.errors} request errors</p></article>`;
}

function matrix(report) {
  const { samples } = report;
  return `<section><h2>${label(report)} <span>Retirement policy</span></h2>
    <div class="scroll" tabindex="0" role="region" aria-label="HTTP outcomes by checkpoint">
    <table><thead><tr><th scope="col">Reader</th>${samples
      .map(
        (s, i) =>
          `<th scope="col">${stages[i]}<small>+${s.atMs} ms</small></th>`,
      )
      .join("")}</tr></thead>
    <tbody>${readers
      .map(
        (reader, i) =>
          `<tr><th scope="row">${names[i]}</th>${samples
            .map((s) => {
              const code = s.status[reader];
              return `<td class="s${code}">${code}<small>${s.state[reader]}</small></td>`;
            })
            .join("")}</tr>`,
      )
      .join("")}</tbody>
    <tfoot><tr><th scope="row">Issuer</th>${samples
      .map((s) => `<td>${s.phase}</td>`)
      .join("")}</tr></tfoot></table></div></section>`;
}

function recovery(report, max) {
  return `<section><h2>${label(report)} <span>Retirement policy</span></h2>
    ${readers
      .map((r, i) => {
        const { failures, recoveryMs } = report.metrics[r];
        const time =
          recoveryMs === null
            ? failures
              ? "Unrecovered"
              : "No rejection"
            : recoveryMs + " ms";
        return `<div class="line"><strong>${names[i]}</strong><span>${failures} × 401</span>
        <div class="track"><div style="width:${max ? (100 * recoveryMs) / max : 0}%"></div></div>
        <b>${time}</b></div>`;
      })
      .join("")}</section>`;
}

export function dashboard(reports) {
  const max = Math.max(
    0,
    ...reports.flatMap((r) =>
      readers.map((key) => r.metrics[key].recoveryMs ?? 0),
    ),
  );
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Keyframe · Authentication</title><style>${css}</style>
<body><main><header><b><i></i> Keyframe</b> <span>${reports[0].mode === "kind" ? "Kubernetes · kind" : "Local · Node.js"} / HTTP</span></header>
<h1>When does a stale reader fail?</h1>
<p>Four readers use one projected file. Each cell records a fresh login to the loopback issuer.</p>
${reports.every((r) => r.passed) ? "" : '<p class="bad">Unexpected responses. See the failed trials below.</p>'}
<div class="cards">${reports.map(summary).join("")}</div>
<input id="auth" type="radio" name="view" checked><label for="auth">HTTP outcomes</label>
<input id="time" type="radio" name="view"><label for="time">Recovery latency</label>
<div class="auth"><p class="legend"><b>204</b> Accepted <b class="bad">401</b> Rejected <b class="error">error</b> Request failed</p>
${reports.map(matrix).join("")}</div>
<div class="time"><p>First observed 401 to the next 204 for each reader. ${max ? `Bars share a ${max} ms scale.` : "No positive recovery interval observed."}</p>
${reports.map((r) => recovery(r, max)).join("")}</div>
<footer>Times include checkpoint spacing, process startup and control overhead. No requests are sampled between checkpoints.</footer>
</main></body></html>`;
}
