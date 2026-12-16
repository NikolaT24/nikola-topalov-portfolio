import { compareQuestions } from "../src/evidence/comparison.ts";
import { evidenceCutoffs } from "../src/evidence/model.ts";
import { escape } from "./layout.mjs";

const topics = {
  variance: "Invoice",
  delivery: "Delivery",
  payment: "Payment",
};
const captions = {
  variance:
    "Both methods find the same order and invoice in either language. The invoice lists two extra units at €24.50 each.",
  before:
    "The dispatch notice says 14 units left the depot. At 10:00 there is no signed count for this order, so neither method can confirm delivery.",
  after:
    "Both methods find the invoice and signed receipt in either language. The warehouse confirmed receipt of 12 units.",
  payment:
    "No document confirms payment. Even a search that finds the invoice should leave this question open.",
};

function snapshot(topic, stage, visible) {
  const rows = compareQuestions(topic, stage)
    .map(
      ({ language, query, runs }) =>
        `<div class="compare-row">
      <div class="compare-query" translate="no" lang="${language}"><b>${language.toUpperCase()}</b><span>${escape(query)}</span></div>
      ${runs
        .map(({ mode, status, citations, matches }) => {
          const supported = status === "supported";
          return `<button type="button" class="compare-cell" data-run="${mode}" data-status="${status}" disabled>
        <span class="compare-method">${mode === "hybrid" ? "Hybrid" : "Keyword"}</span>
        <strong>${supported ? "Supported" : "Insufficient evidence"}</strong>
        <span class="compare-hits">${matches.length ? matches.map((id) => `<span${citations.includes(id) ? ' class="compare-cite"' : ""}><bdi translate="no">${escape(id)}</bdi>${citations.includes(id) ? '<span class="sr"> Cited</span>' : ""}</span>`).join(" ") : "No matching records."}</span>
        <span class="compare-replay">Replay query</span></button>`;
        })
        .join("")}</div>`,
    )
    .join("");
  return `<div class="compare-block" data-topic="${topic}" data-at-stage="${stage}"${visible ? "" : " hidden"}>
    <p class="compare-caption">${captions[topic === "delivery" ? stage : topic]}</p>
    ${rows}</div>`;
}

export function comparison(selected = "variance", cutoff = "after") {
  const stages = ["before", "after"];
  return `<section class="pt-compare" id="translation" aria-labelledby="comparison-title">
    <div class="compare-intro">
      <div><p class="pt-kicker">Paper Trail · Multilingual search</p>
        <h2 id="comparison-title">Does the answer survive translation?</h2></div>
      <p>All records are in English. When either method recognizes a delivery question in English or German, it adds terms like “signed receipt” and “invoice” to the search.</p>
    </div>
    <p class="compare-receipt-note">You withheld the receipt in the investigation. The examples below use all records available at the selected time.</p>
    <div class="compare-controls" hidden>
      <fieldset><legend>Question</legend><div>${Object.entries(topics)
        .map(
          ([id, label]) =>
            `<label><input type="radio" name="compare-topic" value="${id}"${id === selected ? " checked" : ""}><span>${label}</span></label>`,
        )
        .join("")}</div></fieldset>
      <fieldset><legend>Records available by</legend><div>${stages.map((stage) => `<label><input type="radio" name="compare-stage" value="${stage}"${stage === cutoff ? " checked" : ""}><span translate="no">${evidenceCutoffs[stage].slice(11, 16)} UTC</span></label>`).join("")}</div></fieldset>
    </div>
    <noscript><p>${topics[selected]}</p><p>${evidenceCutoffs[cutoff].slice(11, 16)} UTC</p></noscript>
    ${Object.keys(topics)
      .flatMap((topic) =>
        stages.map((stage) =>
          snapshot(topic, stage, topic === selected && stage === cutoff),
        ),
      )
      .join("")}
    <p class="compare-note">Records appear in rank order. Underlined IDs are citations. Each result comes from a test run on this fictional case.</p>
    <p class="sr" role="status" id="compare-status"></p>
  </section>`;
}
