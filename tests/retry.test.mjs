import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyLedger,
  replayRetry,
  retryFixture,
  submitOrder,
} from "../src/retry.ts";

const request = { key: retryFixture.key, quantity: 12 };

test("the same client timeout hides two different durable states", () => {
  const before = replayRetry({ fault: "before" });
  const after = replayRetry({ fault: "after" });
  for (const policy of ["plain", "keyed"]) {
    assert.equal(before[1][policy].write, "aborted");
    assert.equal(after[1][policy].write, "inserted");
    for (const frames of [before, after]) {
      const { client, orderId, httpStatus } = frames[2][policy];
      assert.deepEqual(
        { client, orderId, httpStatus },
        {
          client: "timeout",
          orderId: null,
          httpStatus: null,
        },
      );
    }
    assert.deepEqual(before[2][policy].orders, []);
    assert.deepEqual(after[2][policy].orders, [
      { id: "PO-1001", quantity: 12 },
    ]);
  }
  assert.equal(before[2].keyed.keyCount, 0);
  assert.equal(after[2].keyed.keyCount, 1);
  assert.equal(after[2].plain.keyCount, 0);
});

test("an identical retry after commit duplicates the unguarded order and replays the keyed response", () => {
  const frames = replayRetry();
  assert.deepEqual(
    frames.map((frame) => frame.phase),
    ["submit", "boundary", "timeout", "retry", "result"],
  );
  const { plain, keyed } = frames.at(-1);
  assert.deepEqual(plain.orders, [
    { id: "PO-1001", quantity: 12 },
    { id: "PO-1002", quantity: 12 },
  ]);
  assert.equal(plain.orderId, "PO-1002");
  assert.equal(plain.totalUnits, 24);
  assert.equal(plain.atMostOne, false);
  assert.equal(plain.write, "inserted");
  assert.equal(plain.client, "created");
  assert.deepEqual(keyed.orders, [{ id: "PO-1001", quantity: 12 }]);
  assert.equal(keyed.orderId, "PO-1001");
  assert.equal(keyed.totalUnits, 12);
  assert.equal(keyed.atMostOne, true);
  assert.equal(keyed.write, "reused");
  assert.equal(keyed.client, "replayed");
  assert.equal(keyed.httpStatus, 201);
});

test("a changed body after commit is rejected for the claimed key", () => {
  const frames = replayRetry({ fault: "after", payload: "changed" });
  const { plain, keyed } = frames.at(-1);
  assert.deepEqual(
    frames.map(({ quantity }) => quantity),
    [12, 12, 12, 18, 18],
  );
  assert.equal(plain.totalUnits, 30);
  assert.deepEqual(
    plain.orders.map((order) => order.quantity),
    [12, 18],
  );
  assert.equal(keyed.httpStatus, 409);
  assert.equal(keyed.client, "conflict");
  assert.equal(keyed.write, "rejected");
  assert.equal(keyed.orderId, null);
  assert.strictEqual(keyed.orders, frames[1].keyed.orders);
  assert.equal(keyed.totalUnits, 12);
  assert.equal(keyed.keyCount, 1);
});

test("pre-commit loss leaves the key free for the first successful payload", () => {
  for (const [payload, quantity] of [
    ["same", 12],
    ["changed", 18],
  ]) {
    const { plain, keyed } = replayRetry({ fault: "before", payload }).at(-1);
    for (const lane of [plain, keyed]) {
      assert.deepEqual(lane.orders, [{ id: "PO-1001", quantity }]);
      assert.equal(lane.write, "inserted");
      assert.equal(lane.client, "created");
      assert.equal(lane.httpStatus, 201);
      assert.equal(lane.orderId, "PO-1001");
      assert.equal(lane.atMostOne, true);
    }
    assert.equal(keyed.keyCount, 1);
    assert.equal(plain.keyCount, 0);
  }
});

test("retries and conflicts preserve a committed receipt, and distinct keys identify distinct intent", () => {
  const original = submitOrder(emptyLedger, "keyed", request);
  let ledger = original.ledger;
  for (let i = 0; i < 50; i++) {
    const quantity = i % 2 ? 18 : 12;
    const attempt = submitOrder(ledger, "keyed", { ...request, quantity });
    assert.equal(attempt.outcome, quantity === 12 ? "reused" : "rejected");
    assert.strictEqual(attempt.order, quantity === 12 ? original.order : null);
    assert.strictEqual(attempt.ledger, ledger);
    ledger = attempt.ledger;
  }
  const another = submitOrder(ledger, "keyed", {
    key: "another-intent",
    quantity: 12,
  });
  assert.deepEqual(another.order, { id: "PO-1002", quantity: 12 });
  assert.equal(another.ledger.receipts.length, 2);
  assert.strictEqual(
    submitOrder(another.ledger, "keyed", request).order,
    original.order,
  );
});

test("replays are deterministic, with immutable historical frames", () => {
  const frames = replayRetry();
  assert.deepEqual(frames, replayRetry({ fault: "after", payload: "same" }));
  assert.throws(() => frames.reverse(), TypeError);
  assert.throws(() => {
    frames[0].phase = "result";
  }, TypeError);
  assert.throws(() => {
    frames[2].keyed.client = "created";
  }, TypeError);
  assert.throws(() => frames[1].plain.orders.push(request), TypeError);
  assert.throws(() => {
    frames[1].keyed.orders[0].quantity = 99;
  }, TypeError);
  assert.deepEqual(frames[0].plain.orders, []);
  assert.equal(frames[1].plain.orders.length, 1);
  assert.equal(frames[4].plain.orders.length, 2);
});
