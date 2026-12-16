import assert from "node:assert/strict";
import test from "node:test";
import { contractsPanel } from "../scripts/contracts.mjs";
import { forecastPanel } from "../scripts/forecast.mjs";
import trials from "../scripts/paper-trail/standalone/benchmark/examples.json" with { type: "json" };
import study from "../scripts/forecast-results.json" with { type: "json" };

test("award examples cover a gain, a regression, a confident error and an agreement", () => {
  assert.deepEqual(
    trials.map(({ expected, bm25, reranked, review }) => [
      bm25.ocid === expected.ocid,
      reranked.ocid === expected.ocid,
      review,
    ]),
    [
      [false, true, true],
      [true, false, true],
      [false, false, false],
      [true, true, false],
    ],
  );
  for (const lang of ["en", "de"]) {
    const page = contractsPanel(lang);
    assert.equal((page.match(/name="award-example"/g) || []).length, 4);
    assert.equal((page.match(/ checked/g) || []).length, 1);
    assert.ok(page.includes(lang === "en" ? "£563,110.10" : "563.110,10"));
    assert.ok(page.includes(lang === "en" ? "94.97%" : "94,97"));
    for (const [i, trial] of trials.entries()) {
      const detail = page
        .split('id="award-' + i + '-result"')[1]
        .split("</dl>")[0];
      for (const doc of [trial.bm25, trial.reranked, trial.expected]) {
        assert.ok(
          detail.includes(
            "https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/" +
              doc.ocid +
              '"',
          ),
        );
      }
    }
  }
});

test("each review budget shows the same hits, precision and winner as the time holdout", () => {
  const page = forecastPanel();
  assert.equal(study.test.curve.length, 10);
  for (const row of study.test.curve) {
    const id = "forecast-" + row.percent;
    assert.ok(page.includes('for="' + id + '"'));
    const input = page.split('id="' + id + '"')[1].split(">")[0];
    assert.equal(
      input.includes("checked"),
      row.percent === study.budget_percent,
    );
    const results = page.split('id="' + id + '-ranking"')[1].split("</dl>")[0];
    const values = results.split('<div class="forecast-row').slice(1);
    const hits = [row.frequency, row.model, row.recency];
    assert.equal(values.length, hits.length);
    for (const [i, value] of hits.entries()) {
      assert.ok(values[i].includes("<strong>" + value + "</strong>"));
      assert.ok(
        values[i].includes(((100 * value) / row.reviewed).toFixed(1) + " %"),
      );
      assert.equal(
        values[i].includes("forecast-best"),
        value === Math.max(...hits),
      );
    }
  }
});
