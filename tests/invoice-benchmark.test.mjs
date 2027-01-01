import { compareInvoices, summaries } from "../invoice-benchmark/compare.mjs";
import { fresh } from "../invoice-benchmark/fresh.mjs";
import { freshGold } from "../invoice-benchmark/fresh-gold.mjs";
import published from "../invoice-benchmark/summary.json" with { type: "json" };

import test from "node:test";
import assert from "node:assert/strict";
import { investigateInvoice, evidenceSources } from "../src/evidence/model.ts";
import { evaluateInvoices } from "../invoice-benchmark/evaluate.mjs";
import { transactions } from "../invoice-benchmark/transactions.mjs";
import { gold } from "../invoice-benchmark/gold.mjs";

test("the invoice holdout is disjoint and every gold citation is visible", () => {
  const demo = new Set(evidenceSources.flatMap((s) => [s.id, s.orderId]));
  for (const { key, sources, scope, omit, asOf } of transactions) {
    assert.ok(!demo.has(scope.orderId));
    assert.ok(sources.every((s) => !demo.has(s.id) && !demo.has(s.orderId)));
    const [, ids = [], expected] = gold[key];
    assert.equal(Boolean(expected), ids.length > 0);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) {
      const matches = sources.filter(
        (s) =>
          s.id === id &&
          s.orderId === scope.orderId &&
          s.id !== omit &&
          Date.parse(s.at) <= Date.parse(asOf),
      );
      assert.equal(matches.length, 1, key);
    }
  }
});

test("reordering inputs preserves the trace and the runner withholds all labels", () => {
  const report = evaluateInvoices((request) => {
    assert.deepEqual(Object.keys(request).sort(), [
      "asOf",
      "mode",
      "omit",
      "query",
      "scope",
      "sources",
    ]);
    const trace = investigateInvoice(request);
    assert.deepEqual(
      investigateInvoice({ ...request, sources: request.sources.toReversed() }),
      trace,
    );
    return trace;
  });
  assert.equal(report.orders, 28);
  for (const { summary, cases } of Object.values(report.modes)) {
    assert.equal(summary.answerable, 13);
    assert.equal(summary.unanswerable, 15);
    assert.equal(summary.required, 33);
    assert.equal(summary.falseSupport, 0);
    assert.ok(cases.every((r) => r.evidenceOK));
    assert.ok(summary.correctSupported >= 12);
    assert.equal(summary.correctAbstentions, 15);
    assert.ok(summary.foundAt3 >= 29);
    assert.equal(summary.exact, cases.filter((r) => r.pass).length);
  }
});

test("bad findings, extra citations and blanket abstention cannot pass as correct", () => {
  const changed = [
    (trace) => ({ ...trace, answer: "Paid." }),
    (trace) => ({
      ...trace,
      citations: [...trace.citations, trace.citations[0]],
    }),
    (trace) => ({ ...trace, ranked: [] }),
    (trace) => ({
      ...trace,
      status: "insufficient",
      answer: "Insufficient evidence.",
      citations: [],
    }),
  ];
  for (const mutate of changed) {
    const report = evaluateInvoices((request) => {
      const trace = investigateInvoice(request);
      return trace.status === "supported" ? mutate(trace) : trace;
    });
    for (const { summary } of Object.values(report.modes)) {
      assert.equal(summary.correctSupported, 0);
      assert.equal(summary.exact, summary.unanswerable);
    }
  }
});

test("paired invoice measurements are reproducible and use disjoint targets", () => {
  const prior = new Set(
    [...transactions.flatMap((r) => r.sources), ...evidenceSources].map(
      (r) => r.orderId,
    ),
  );
  for (const { key, scope, sources, asOf, omit } of fresh) {
    assert.ok(!prior.has(scope.orderId));
    const [, ids = []] = freshGold[key];
    assert.equal(ids.length, new Set(ids).size);
    for (const id of ids) {
      assert.equal(
        sources.filter(
          (s) =>
            s.id === id &&
            s.orderId === scope.orderId &&
            s.at <= asOf &&
            s.id !== omit,
        ).length,
        1,
      );
    }
  }
  const paired = compareInvoices();
  assert.deepEqual(summaries(paired), published);
  for (const { score, scoped } of Object.values(paired)) {
    for (const mode of ["keyword", "hybrid"]) {
      const after = scoped[mode];
      assert.equal(after.summary.falseSupport, 0);
      assert.ok(after.cases.every((r) => r.evidenceOK));
      assert.ok(
        after.cases.every((r, i) => r.pass || !score[mode].cases[i].pass),
      );
    }
  }
});
