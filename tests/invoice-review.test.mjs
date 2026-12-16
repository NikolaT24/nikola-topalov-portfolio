import assert from "node:assert/strict";
import test from "node:test";
import { order, reconcile } from "../server/workbench.ts";
import {
  confirmedFindings,
  invoiceFor,
  reviewSummary,
  unitPriceCents,
} from "../src/invoice-review.ts";

test("the invoice field accepts decimal euros exactly within the service contract", () => {
  for (const [value, expected] of [
    ["0", 0],
    ["0.01", 1],
    [" 24,5 ", 2450],
    ["24.50", 2450],
    ["10000.00", 1000000],
  ]) {
    assert.equal(unitPriceCents(value), expected);
  }
  for (const invalid of [
    "",
    "-2.00",
    "0.001",
    "1e2",
    "0x20",
    "12,3,4",
    "10000.01",
    "99999999999999999999999",
  ]) {
    assert.equal(unitPriceCents(invalid), undefined);
  }
});

test("the checked order yields both a buyer note and the exact submitted JSON", () => {
  const submitted = { ...invoiceFor(order), quantity: 14 };
  const summary = reviewSummary(order, submitted, reconcile(order, submitted));
  assert.equal(summary.headline, "€49.00 above order");
  assert.deepEqual(summary.lines, [
    "Quantity is 12 on the order and 14 on the invoice.",
  ]);
  assert.match(summary.next, /delivered quantity/);
  assert.deepEqual(JSON.parse(summary.note.split("\n").at(-1)), submitted);
  const cheaper = { ...invoiceFor(order), unitCents: 2449 };
  assert.equal(
    reviewSummary(order, cheaper, reconcile(order, cheaper)).headline,
    "€0.12 below order",
  );
});

test("two offsetting discrepancies are still a conflict at the same line total", () => {
  const submitted = { ...invoiceFor(order), quantity: 24, unitCents: 1225 };
  const findings = reconcile(order, submitted);
  const summary = reviewSummary(order, submitted, findings);
  assert.equal(summary.headline, "Equal totals, different terms");
  assert.equal(summary.lines.length, 2);
  assert.match(summary.lines[1], /€24.50.*€12.25/);
  assert.match(summary.next, /quantity and agreed unit price/);
  const corrected = invoiceFor(order);
  assert.equal(
    reviewSummary(order, corrected, reconcile(order, corrected)).headline,
    "Invoice matches the order",
  );
});

test("a currency conflict has no numeric variance without an exchange rate", () => {
  const submitted = { ...invoiceFor(order), currency: "USD", unitCents: 2950 };
  const summary = reviewSummary(order, submitted, reconcile(order, submitted));
  assert.equal(summary.headline, "Order and invoice use different currencies");
  assert.match(summary.lines.join("\n"), /€24\.50.*29\.50 USD/);
  assert.match(summary.next, /currency before comparing/);
  assert.doesNotMatch(summary.note, /above order|below order/);
});

test("only a coherent API receipt for the checked order may be presented", () => {
  const differences = reconcile(order, { ...invoiceFor(order), quantity: 14 });
  const mismatch = { orderId: order.id, matched: false, differences };
  const match = { orderId: order.id, matched: true, differences: [] };
  assert.deepEqual(confirmedFindings(mismatch, order.id, 409), differences);
  assert.deepEqual(confirmedFindings(match, order.id, 200), []);
  for (const [data, code] of [
    [mismatch, 200],
    [match, 409],
    [{ ...match, orderId: "another" }, 200],
    [{ ...mismatch, differences: [null] }, 409],
    [{ error: "bad gateway" }, 502],
  ]) {
    assert.throws(() => confirmedFindings(data, order.id, code));
  }
});

test("a well-formed response from another edit cannot authorize this invoice", () => {
  const invoice = { ...invoiceFor(order), quantity: 24, unitCents: 1225 };
  const expected = { order, invoice };
  const differences = reconcile(order, invoice);
  const conflict = { orderId: order.id, matched: false, differences };
  assert.deepEqual(
    confirmedFindings(conflict, order.id, 409, expected),
    differences,
  );
  for (const bad of [
    differences.slice(0, 1),
    [differences[0], differences[0]],
    [differences[0], { ...differences[1], received: 0 }],
  ]) {
    assert.throws(() =>
      confirmedFindings(
        { ...conflict, differences: bad },
        order.id,
        409,
        expected,
      ),
    );
  }
  assert.throws(() =>
    confirmedFindings(
      { orderId: order.id, matched: true, differences: [] },
      order.id,
      200,
      expected,
    ),
  );
});
