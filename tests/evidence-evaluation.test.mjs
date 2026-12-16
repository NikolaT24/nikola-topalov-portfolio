import test from "node:test";
import assert from "node:assert/strict";
import { runEvidence } from "../src/evidence/model.ts";
import { evaluateEvidence } from "../src/evidence/evaluation.ts";

test("evaluation reports the measured decision and source counts for two independent modes", () => {
  const result = evaluateEvidence();
  assert.equal(result.k, 3);
  assert.equal(result.caseCount, 12);
  for (const mode of Object.values(result.modes)) {
    assert.equal(mode.total, result.caseCount);
    assert.equal(new Set(mode.cases.map((row) => row.id)).size, mode.total);
    assert.equal(mode.passed, mode.cases.filter((row) => row.pass).length);
    const relevant = mode.cases.flatMap((row) =>
      row.expectedCitations.map((id) => row.retrieved.includes(id)),
    );
    assert.equal(relevant.length, 10);
    assert.equal(mode.recallAtK.expected, relevant.length);
    assert.equal(mode.recallAtK.found, relevant.filter(Boolean).length);
    assert.equal(mode.recallAtK.value, mode.recallAtK.found / relevant.length);
    for (const row of mode.cases) {
      assert.ok(row.retrieved.length <= result.k);
      if (row.omit) assert.ok(!row.retrieved.includes(row.omit));
      if (row.stage === "before") assert.ok(!row.retrieved.includes("GR-118"));
    }
  }
});
for (const name of ["keyword", "hybrid"]) {
  test(`${name} passes decisive, ablated, time-limited, and unanswerable controls`, () => {
    const rows = evaluateEvidence().modes[name].cases;
    for (const id of [
      "delivery",
      "dock-paraphrase",
      "variance",
      "charge-paraphrase",
      "early-variance",
      "early-delivery",
      "withheld-receipt",
      "withheld-order",
      "withheld-invoice",
      "other-order",
      "unproven-settlement",
      "outside-record",
    ]) {
      const row = rows.find((row) => row.id === id);
      assert.equal(
        row?.pass,
        true,
        id + " should match its labeled verdict and citations",
      );
      if (row.expectedStatus === "supported")
        assert.deepEqual(
          row.missingEvidence,
          [],
          id + " lost a top-three source",
        );
    }
  });
}

test("a reversed finding fails even with the expected status and exact citations", () => {
  const evaluation = evaluateEvidence((request) => {
    const result = runEvidence(request);
    return {
      ...result,
      answer: result.answer.replace("were not received", "were received"),
    };
  });
  const row = evaluation.modes.hybrid.cases.find(({ id }) => id === "delivery");
  assert.equal(row.actualStatus, row.expectedStatus);
  assert.deepEqual(row.actualCitations, row.expectedCitations);
  assert.notEqual(row.actualAnswer, row.expectedAnswer);
  assert.equal(row.pass, false);
  assert.equal(evaluation.modes.hybrid.passed, 10);
});
