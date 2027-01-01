import { isDeepStrictEqual } from "node:util";
import { investigateInvoice } from "../src/evidence/model.ts";
import { transactions } from "./transactions.mjs";
import { gold } from "./gold.mjs";

const sorted = (ids) => [...ids].sort();

function score({ key, ...request }, mode, run, labels) {
  // Do not pass keys, categories, labels or expected citations to the engine.
  const result = run(structuredClone({ ...request, mode }));
  const [category, ids = [], expectedAnswer = "Insufficient evidence."] =
    labels[key];
  const expectedStatus = ids.length ? "supported" : "insufficient";
  const retrieved = result.ranked.map(({ id }) => id);
  const visible = new Set(
    request.sources
      .filter(
        (s) =>
          s.id !== request.omit && Date.parse(s.at) <= Date.parse(request.asOf),
      )
      .map((s) => s.id),
  );
  const evidenceOK =
    retrieved.every((id) => visible.has(id)) &&
    result.citations.every((id) => retrieved.includes(id)) &&
    new Set(retrieved).size === retrieved.length &&
    retrieved.length <= 4;
  const pass =
    expectedStatus === result.status &&
    result.answer === expectedAnswer &&
    isDeepStrictEqual(sorted(ids), sorted(result.citations)) &&
    evidenceOK;
  return {
    key,
    order: request.scope.orderId,
    category,
    query: request.query,
    pass,
    expectedStatus,
    expectedAnswer,
    expectedCitations: ids,
    status: result.status,
    answer: result.answer,
    citations: result.citations,
    retrieved,
    evidenceOK,
    missingAt3: ids.filter((id) => !retrieved.slice(0, 3).includes(id)),
  };
}

function summarize(cases) {
  const positive = cases.filter((r) => r.expectedStatus === "supported");
  const negative = cases.filter((r) => r.expectedStatus === "insufficient");
  const required = positive.flatMap((r) => r.expectedCitations).length;
  const missing = positive.flatMap((r) => r.missingAt3).length;
  return {
    exact: cases.filter((r) => r.pass).length,
    total: cases.length,
    correctSupported: positive.filter((r) => r.pass).length,
    answerable: positive.length,
    correctAbstentions: negative.filter((r) => r.pass).length,
    unanswerable: negative.length,
    falseSupport: negative.filter((r) => r.status === "supported").length,
    falseAbstentions: positive.filter((r) => r.status === "insufficient")
      .length,
    foundAt3: required - missing,
    required,
  };
}

export function evaluateInvoices(
  run = investigateInvoice,
  rows = transactions,
  labels = gold,
  dataset = "Synthetic invoice holdout v1",
) {
  const keys = rows.map((r) => r.key);
  const orders = new Set(rows.map((r) => r.scope.orderId));
  if (
    orders.size !== keys.length ||
    !isDeepStrictEqual(sorted(keys), sorted(Object.keys(labels)))
  )
    throw new Error(
      "Expected one gold entry and one distinct order per transaction",
    );
  const modes = {};
  for (const mode of ["keyword", "hybrid"]) {
    const cases = rows.map((row) => score(row, mode, run, labels));
    const categories = Object.groupBy(cases, (row) => row.category);
    modes[mode] = {
      summary: summarize(cases),
      byCategory: Object.fromEntries(
        Object.entries(categories).map(([name, rows]) => [
          name,
          summarize(rows),
        ]),
      ),
      cases,
    };
  }
  return { dataset, orders: orders.size, modes };
}

if (import.meta.main) {
  const report = evaluateInvoices();
  if (process.argv.includes("--json"))
    console.log(JSON.stringify(report, null, 2));
  else
    for (const [mode, { summary, cases }] of Object.entries(report.modes)) {
      console.log(mode, summary);
      for (const row of cases.filter((r) => !r.pass)) console.log("Miss", row);
    }
}
