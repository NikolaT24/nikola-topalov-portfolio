import study from "./forecast-results.json" with { type: "json" };
import { externalHref } from "./layout.mjs";

const { test } = study;
const methods = [
  ["frequency", "Purchase frequency"],
  ["model", "Gradient boosting"],
  ["recency", "Recency"],
];

// Render all ten measured points. A native radio group keeps the comparison
// keyboard-accessible even when the interactive K-means demo is offline.
function option(row) {
  const { percent, reviewed } = row;
  const id = "forecast-" + percent;
  const best = Math.max(...methods.map(([key]) => row[key]));
  const rows = methods.map(([key, name]) => {
    const hits = row[key];
    const precision = (hits * 100) / reviewed;
    return `<div class="forecast-row${hits === best ? " forecast-best" : ""}">
      <dt>${name}</dt>
      <dd><strong>${hits}</strong> <strong>${precision.toFixed(1)} %</strong>
      <span aria-hidden="true" class="forecast-track"><span style="width:${precision.toFixed(3)}%"></span></span></dd>
    </div>`;
  });
  return `<input class="sr" type="radio" id="${id}" name="forecast-budget" value="${percent}" aria-describedby="${id}-ranking"${percent === study.budget_percent ? " checked" : ""}>
    <label for="${id}">${percent} %</label>
    <div class="forecast-result" id="${id}-ranking">
      <p>Repeat buyers among the top <strong>${reviewed.toLocaleString("en-GB")}</strong></p>
      <dl>${rows.join("")}</dl>
    </div>`;
}

export function forecastPanel() {
  const [lower, upper] = test.precision_gain_over_frequency_ci95;
  const advantage =
    test.metrics.frequency.precision - test.metrics.model.precision;
  const points = (value) => (100 * value).toFixed(1);
  return `<section class="case-section forecast" id="case-evidence" aria-labelledby="forecast-title">
    <div class="forecast-intro">
      <p class="eyebrow"><span></span>UCI Online Retail · 2011</p>
      <h2 id="forecast-title">What changes between 10% and 20%?</h2>
      <p class="section-copy">I ranked 2,559 customers using their previous 90 days of purchases. From 9 November to 8 December, 1,101 of them bought again.</p>
      <p class="section-copy">Choose how much of each list to review. At 20%, purchase frequency found 21 more repeat buyers than gradient boosting. At 10%, boosting led by just one.</p>
    </div>
    <fieldset class="forecast-card">
      <legend class="sr">Share of customers to review</legend>
      <p aria-hidden="true">Share of customers to review</p>
      <div class="forecast-grid">${test.curve.map(option).join("")}</div>
    </fieldset>
    <div class="forecast-notes">
      <details class="proof">
        <summary>How I tested the rankings</summary>
        <p>I trained on seven earlier periods and chose the model using a validation period starting on 10 October. I fixed the review limit at 20% before testing. The other limits show how sensitive the result is to that choice.</p>
        <p>Frequency counts distinct invoices. Recency puts the latest purchase first. I round the list length down and break ties by customer ID. Precision is the share of people on each list who bought again.</p>
        <p>At 20%, frequency led boosting by ${points(advantage)} percentage points in precision. The 95% interval was ${points(-upper)} to ${points(-lower)} points across ${test.bootstrap_draws.toLocaleString("en-GB")} paired bootstrap samples of the test customers. I kept the models fixed.</p>
        <p>This test covers one retailer over one month. It measures who bought again. It cannot tell us whether contacting anyone would have changed their decision.</p>
      </details>
      <div class="forecast-links">
        <a class="text-link" ${externalHref("https://github.com/NikolaT24/Data-Mining/blob/main/repurchase/results.json")}>View all results (JSON)</a>
        <a class="text-link" ${externalHref("https://doi.org/10.24432/C5BW33")}>D. Chen · UCI Online Retail (CC BY 4.0)</a>
      </div>
    </div>
  </section>`;
}
