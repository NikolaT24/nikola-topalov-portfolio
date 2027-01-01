import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import example from "../docs/invoice-example.json" with { type: "json" };
import { investigateInvoice } from "../src/evidence/model.ts";

const [po, bill, credit] = example.sources;
const receipt = {
  id: "Dock-Slip",
  orderId: example.scope.orderId,
  at: "2026-07-14T11:00:00Z",
  kind: "Goods receipt",
  title: "Signed receipt",
  text: "Warehouse received four units.",
  line: {
    type: "receiving",
    lineId: "A",
    sku: "Cap",
    shipment: "Dock-2",
    quantity: 4,
    unreceivedBilledUnits: 3,
    signed: true,
    closed: true,
  },
};
const update = (row, fields) => ({ ...row, line: { ...row.line, ...fields } });
const delivery = "Were the three extra items delivered for BUY-47?";
const variance = "What is the invoice difference?";
const ask = (sources, query = delivery, options = {}) =>
  investigateInvoice({ ...example, sources, query, ...options });

function abstains(trace) {
  assert.equal(trace.status, "insufficient");
  assert.equal(trace.answer, "Insufficient evidence.");
  assert.deepEqual(trace.citations, []);
}

test("the local JSON command uses the caller's dossier and verifies numeric premises", () => {
  const trace = JSON.parse(
    execFileSync(process.execPath, ["scripts/paper-trail/invoice.mjs"], {
      input: JSON.stringify(example),
      encoding: "utf8",
    }),
  );
  assert.deepEqual(trace, investigateInvoice(example));
  assert.deepEqual(trace.citations, ["O-47", "B-47", "C-47"]);
  assert.match(trace.answer, /Net GBP 14.70. Difference \+GBP 4.90\.$/);
  assert.doesNotMatch(JSON.stringify(trace), /PO-1042|INV-204|GR-118/);
  assert.deepEqual(
    JSON.parse(trace.prompt.split("\n\n")[1]).scope,
    example.scope,
  );
  for (const q of [
    "Why is B-47 £4.90 higher than BUY-47?",
    "Warum ist die Rechnung 4,90 GBP höher als die Bestellung?",
  ])
    assert.equal(ask(example.sources, q).status, "supported", q);
  for (const q of [
    "Why is B-47 £7.35 higher than BUY-47?",
    "Why is B-48 £4.90 higher than BUY-47?",
    "Why is the invoice €4.90 higher?",
    "Did we receive all seven units for BUY-48?",
    "Has the vendor been paid?",
    "Were three additional items delivered by 5?",
    "Who released the order?",
  ])
    abstains(ask([...example.sources, receipt], q));
});

test("invisible conflicts cannot change prompts, scores, citations or terms", () => {
  const rows = [bill, receipt];
  const future = { ...bill, id: "Future", at: "2026-07-14T15:00:00.001Z" };
  const expected = ask(rows);
  assert.equal(
    expected.answer,
    "Billed 7 units. Received 4 units. Missing 3 units.",
  );
  assert.deepEqual(expected, ask([...rows, future]));
  const duplicate = { ...future, at: example.asOf };
  assert.deepEqual(
    expected,
    ask([...rows, duplicate], delivery, { omit: duplicate.id }),
  );
  abstains(ask([...rows, duplicate]));
  abstains(ask([...rows, bill]));
  abstains(ask(rows, delivery, { omit: receipt.id }));
  assert.throws(() => ask(rows, delivery, { asOf: "2026-02-31T12:00:00Z" }));
});

test("a zero-score rival vetoes the finding even below retrieval depth", () => {
  const silent = { ...receipt, id: "Recount", title: "Archive", text: "" };
  const notes = ["a", "b"].map((id) => ({
    ...silent,
    id,
    kind: "Message",
    title: "billed",
    line: undefined,
  }));
  for (const mode of ["keyword", "hybrid"]) {
    const rows = [bill, receipt, ...notes];
    const clean = ask(rows, delivery, { mode });
    assert.equal(clean.status, "supported");
    const conflict = ask(
      [...rows, update(silent, { quantity: -1 })],
      delivery,
      { mode },
    );
    assert.equal(conflict.ranked.length, 4);
    assert.ok(!conflict.ranked.some((hit) => hit.id === silent.id));
    abstains(conflict);
    for (const rival of [
      { ...bill, id: "XX" },
      { ...receipt, id: "FF" },
    ])
      abstains(ask([rival, ...rows], delivery, { mode }));
    abstains(ask([po, bill, { ...po, id: "alt" }], variance, { mode }));
    abstains(
      ask([bill, { ...receipt, title: "", text: "" }], delivery, { mode }),
    );
  }
});

test("only consecutive signed increments with a final reconciliation establish receipt", () => {
  const first = update(
    { ...receipt, id: "a" },
    { part: 1, quantity: 2, closed: false, unreceivedBilledUnits: 0 },
  );
  const last = update(
    { ...receipt, id: "b", at: "2026-07-14T11:01:00Z" },
    { part: 2, quantity: 2 },
  );
  const result = ask([last, bill, first]);
  assert.deepEqual(result.citations, [bill.id, first.id, last.id]);
  assert.deepEqual(result, ask([bill, first, last]));
  assert.equal(result.answer, ask([bill, receipt, credit]).answer);
  for (const rows of [
    [first],
    [last],
    [first, receipt],
    [first, update(last, { part: 3 })],
    [first, update(last, { part: 1 })],
    [first, update(last, { closed: false })],
    [update(first, { signed: false }), last],
    [first, { ...last, at: bill.at }],
    [first, update(last, { shipment: "Dock-3" })],
    [first, update(last, { quantity: 3 })],
  ])
    abstains(ask([bill, ...rows]));
});

test("credit integrity, chronology and amount bounds are checked before netting", () => {
  for (const bad of [
    { ...credit, at: po.at },
    update(credit, { invoiceId: "another" }),
    update(credit, { currency: "USD" }),
    update(credit, { totalMinor: 244 }),
    update(credit, { unitPriceMinor: 5, totalMinor: 5 }),
    update(credit, { quantity: 8, totalMinor: 1960 }),
    update(credit, { quantity: -1, totalMinor: -245 }),
    { ...credit, title: "Archive", text: "PDF" },
  ])
    abstains(ask([po, bill, bad], variance));
  abstains(ask([po, bill, credit, credit], variance));
  abstains(
    ask(
      [
        po,
        bill,
        credit,
        update({ ...credit, id: "all" }, { quantity: 7, totalMinor: 1715 }),
      ],
      variance,
    ),
  );
  abstains(ask([po, bill], example.query));
  const balance = update(credit, { quantity: 3, totalMinor: 735 });
  assert.match(
    ask([po, bill, balance], variance).answer,
    /Difference GBP 0.00/,
  );
  abstains(ask([po, bill, balance], "Why is the invoice higher?"));
  assert.match(
    ask([po, bill, credit], variance, { omit: credit.id }).answer,
    /\+GBP 7.35/,
  );
});

test("a missing line cannot erase a competing authority and dates must be UTC", () => {
  for (const other of [bill, receipt]) {
    const malformed = { ...other, id: "broken", line: undefined };
    abstains(ask([bill, receipt, malformed]));
  }
  assert.throws(() => ask([bill, { ...receipt, at: "yesterday" }]));
  abstains(ask([bill, update(receipt, { quantity: 4.1 })]));
  abstains(
    ask(
      [po, update(bill, { totalMinor: Number.MAX_SAFE_INTEGER + 1 })],
      variance,
    ),
  );
});

test("no amount of matching correspondence can displace a positive authority", () => {
  const clean = [po, bill, credit];
  const decoys = Array.from({ length: 19 }, (_, i) => ({
    ...bill,
    id: "forward-" + i,
    kind: "Support note",
    title: "Invoice difference",
    text: "Approved purchase order billed credit note",
  }));
  for (const mode of ["keyword", "hybrid"]) {
    const expected = ask(clean, variance, { mode });
    const rows = [...decoys, ...clean];
    const actual = ask(rows, variance, { mode });
    assert.equal(actual.ranked.length, 4);
    assert.deepEqual(actual.citations, expected.citations);
    assert.equal(actual.answer, expected.answer);
    assert.equal(actual.status, "supported");
    abstains(
      ask(
        [...rows, { ...bill, id: "conflict", title: "", text: "" }],
        variance,
        { mode },
      ),
    );
    abstains(
      ask([...decoys, po, { ...bill, title: "", text: "" }], variance, {
        mode,
      }),
    );
  }
});
