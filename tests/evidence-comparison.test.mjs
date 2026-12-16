import test from "node:test";
import assert from "node:assert/strict";
import { compareQuestions } from "../src/evidence/comparison.ts";
import { evidencePresets, runEvidence } from "../src/evidence/model.ts";

for (const stage of ["before", "after"]) {
  for (const topic of ["variance", "payment", "delivery"]) {
    test(`comparison · ${topic} · ${stage} · English and German`, () => {
      const pairs = compareQuestions(topic, stage);
      assert.deepEqual(
        pairs.map((row) => row.language),
        ["en", "de"],
      );
      const preset = evidencePresets.find((item) => item.id === topic);
      for (const row of pairs) {
        const { language, query, runs } = row;
        assert.equal(query, language === "en" ? preset.query : preset.de);
        assert.deepEqual(
          runs.map((run) => run.mode),
          ["keyword", "hybrid"],
        );
        for (const { mode, status, citations, matches } of runs) {
          const expected =
            topic === "variance"
              ? ["PO-1042", "INV-204"]
              : topic === "delivery" && stage === "after"
                ? ["INV-204", "GR-118"]
                : [];
          assert.deepEqual(citations, expected);
          assert.equal(status, expected.length ? "supported" : "insufficient");
          assert.ok(citations.every((id) => matches.includes(id)));
          if (stage === "before") assert.ok(!matches.includes("GR-118"));
          if (topic === "payment" && language === "de")
            assert.deepEqual(matches, []);
          const replay = runEvidence({ query, mode, stage });
          assert.deepEqual(
            matches,
            replay.ranked.slice(0, 3).map((hit) => hit.id),
          );
        }
      }
    });
  }
}
test("a comparison must name a supported question and cutoff", () => {
  assert.throws(() => compareQuestions("unknown", "before"), RangeError);
  assert.throws(() => compareQuestions("variance", "later"), RangeError);
});
