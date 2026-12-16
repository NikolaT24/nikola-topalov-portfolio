import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeDecision,
  decisionSources,
  defaultDecisionMask,
} from "../src/evidence/decision.ts";
import { evidenceSources, runEvidence } from "../src/evidence/model.ts";

// Independently specified checklist for a reviewer. No ordering rule from the engine is reused.
const names = ["PO-1042", "INV-204", "GR-118", "CN-204-2"];
const outcomes = [
  "review", // nothing available
  "review", // order only
  "review", // invoice only
  "hold", // two billed items above authorization
  "review", // receipt only
  "review", // order and receipt; invoice missing
  "hold", // two billed items above signed receipt
  "hold", // both discrepancies proven
  "review", // credit note only
  "review", // order and credit; no invoice
  "review", // net bill known without a comparator
  "review", // authorized amount matched; no receipt
  "review", // receipt and credit; no invoice
  "review", // original invoice missing
  "review", // receipt matches; no authorization record
  "consistent", // authorized quantity, net billing and signed receipt agree
];

// The oracle treats evidence as sets of document names. It compares all 256
// ordered pairs using symmetric difference, independent of the bitwise search.
const evidenceSets = [
  [],
  [0],
  [1],
  [0, 1],
  [2],
  [0, 2],
  [1, 2],
  [0, 1, 2],
  [3],
  [0, 3],
  [1, 3],
  [0, 1, 3],
  [2, 3],
  [0, 2, 3],
  [1, 2, 3],
  [0, 1, 2, 3],
].map((indices) => indices.map((i) => names[i]));

test("all sixteen verdicts cite only available documents and retain supported holds", () => {
  for (const [mask, verdict] of outcomes.entries()) {
    const result = analyzeDecision(mask);
    assert.deepEqual(result.states, outcomes);
    assert.equal(result.statesChecked, 16);
    assert.equal(result.verdict, verdict, `Mask ${mask}`);
    assert.deepEqual(result.citations, evidenceSets[mask]);
    assert.deepEqual(
      result.missing,
      names.slice(0, 3).filter((id) => !evidenceSets[mask].includes(id)),
    );
    const expectedConflicts = {
      3: ["order"],
      6: ["receipt"],
      7: ["order", "receipt"],
    };
    assert.deepEqual(result.conflicts, expectedConflicts[mask] ?? []);
  }
});

test("the counterfactual credit reconciles in integer euro cents without changing the original dossier", () => {
  const baseline = analyzeDecision(defaultDecisionMask);
  assert.deepEqual(
    [
      baseline.orderedUnits,
      baseline.billedUnits,
      baseline.receivedUnits,
      baseline.netBilledUnits,
    ],
    [12, 14, 12, 14],
  );
  assert.deepEqual(
    [
      baseline.orderMinor,
      baseline.grossInvoiceMinor,
      baseline.unreceivedMinor,
      baseline.overOrderMinor,
    ],
    [29400, 34300, 4900, 4900],
  );
  assert.equal(baseline.creditMinor, 0);
  const credited = analyzeDecision(15);
  assert.deepEqual(
    [
      credited.creditUnits,
      credited.unitPriceMinor,
      credited.creditMinor,
      credited.netBilledUnits,
      credited.netInvoiceMinor,
    ],
    [2, 2450, 4900, 12, 29400],
  );
  assert.equal(credited.grossInvoiceMinor, 34300);
  assert.equal(credited.billedUnits, 14);
  assert.equal(credited.overOrderMinor, 0);
  assert.equal(credited.unreceivedMinor, 0);
  for (const [mask, available] of evidenceSets.entries()) {
    const result = analyzeDecision(mask);
    assert.equal(
      result.netBilledUnits,
      !available.includes(names[1])
        ? null
        : available.includes(names[3])
          ? 12
          : 14,
    );
    assert.equal(
      result.netInvoiceMinor,
      !available.includes(names[1])
        ? null
        : available.includes(names[3])
          ? 29400
          : 34300,
    );
    assert.equal(
      result.unreceivedMinor,
      !available.includes(names[1]) || !available.includes(names[2])
        ? null
        : available.includes(names[3])
          ? 0
          : 4900,
    );
    assert.equal(
      result.overOrderMinor,
      !available.includes(names[1]) || !available.includes(names[0])
        ? null
        : available.includes(names[3])
          ? 0
          : 4900,
    );
  }
  assert.deepEqual(
    decisionSources.map((s) => s.id),
    names,
  );
  assert.deepEqual(
    decisionSources.slice(0, 3).map((s) => s.at),
    ["2026-03-16T08:05:00Z", "2026-03-16T09:20:00Z", "2026-03-16T11:15:00Z"],
  );
  assert.ok(decisionSources[3].at > decisionSources[2].at);
  assert.ok(!evidenceSources.some((s) => s.id === names[3]));
  const payment = runEvidence({
    query: "Has the supplier been paid?",
    stage: "after",
    mode: "hybrid",
  });
  assert.equal(payment.status, "insufficient");
  assert.deepEqual(payment.citations, []);
});

test("every minimal change set is present, unique and reproducible across all 256 pairs", () => {
  for (const [mask, current] of evidenceSets.entries()) {
    const result = analyzeDecision(mask);
    assert.equal(result.alternatives.length, 2);
    assert.deepEqual(
      new Set(result.alternatives.map((a) => a.verdict)),
      new Set(outcomes.filter((v) => v !== result.verdict)),
    );
    for (const alternative of result.alternatives) {
      const candidates = evidenceSets.flatMap((next, m) => {
        if (outcomes[m] !== alternative.verdict) return [];
        return [
          {
            mask: m,
            added: next.filter((id) => !current.includes(id)),
            removed: current.filter((id) => !next.includes(id)),
          },
        ];
      });
      const changes = (c) => c.added.length + c.removed.length;
      const minimum = Math.min(...candidates.map(changes));
      assert.equal(alternative.distance, minimum);
      assert.deepEqual(
        alternative.changes,
        candidates.filter((c) => changes(c) === minimum),
      );
      for (const c of alternative.changes)
        assert.equal(analyzeDecision(c.mask).verdict, alternative.verdict);
    }
  }
});

test("the invoice is needed for clearance and hiding it is only a move to review", () => {
  const [review, cleared] = analyzeDecision(7).alternatives;
  assert.deepEqual(review.changes, [
    { mask: 5, added: [], removed: ["INV-204"] },
  ]);
  assert.deepEqual(cleared.changes, [
    { mask: 15, added: ["CN-204-2"], removed: [] },
  ]);
  assert.deepEqual(
    analyzeDecision(0)
      .alternatives.find((a) => a.verdict === "hold")
      .changes.map((c) => c.mask),
    [3, 6],
  );
  assert.deepEqual(
    analyzeDecision(15)
      .alternatives.find((a) => a.verdict === "review")
      .changes.map((c) => c.mask),
    [11, 13, 14],
  );
});

test("invalid masks never silently select another evidence set", () => {
  for (const bad of [
    -1,
    16,
    42,
    1.5,
    NaN,
    Infinity,
    -Infinity,
    "7",
    null,
    undefined,
  ])
    assert.throws(() => analyzeDecision(bad), RangeError);
});
