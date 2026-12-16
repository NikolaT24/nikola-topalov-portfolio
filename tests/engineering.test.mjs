import test from "node:test";
import assert from "node:assert/strict";
import {
  replay,
  explore,
  makeSchedule,
} from "../src/engineering/concurrency.ts";
import {
  orient,
  nearLine,
  ordinary,
  verifyKernel,
  exactProducts,
  shoelace,
} from "../src/engineering/precision.ts";
test("exhaustive exploration agrees with an independent count of all non-overlapping winners", () => {
  // If the first two actions belong to one client, it wins before anyone else sees FREE.
  // Otherwise at least two readers observed FREE. Remaining clients preserve their own order.
  for (const [n, total, clean] of [
    [2, 6, 2],
    [3, 90, 18],
    [4, 2520, 360],
  ]) {
    const split = explore(n, "split"),
      fixed = explore(n, "cas");
    assert.equal(split.total, total);
    assert.equal(split.violations, total - clean);
    assert.equal(split.maxReceipts, n);
    assert.ok(split.firstWitness);
    assert.ok(replay(n, split.firstWitness, "split").at(-1).receipts > 1);
    assert.deepEqual(fixed, {
      total,
      violations: 0,
      maxReceipts: 1,
      firstWitness: null,
    });
  }
});
test("the selected order changes the observed owner and acknowledgements", () => {
  for (const n of [2, 3, 4]) {
    const result = (p, mode) => replay(n, makeSchedule(n, p), mode).at(-1);
    assert.equal(result("serial", "split").receipts, 1);
    assert.equal(result("reads-first", "split").receipts, n);
    assert.equal(result("reverse", "split").owner, 0);
    assert.equal(result("reverse", "cas").owner, n - 1);
  }
});
test("invalid execution descriptions are rejected", () => {
  for (const sequence of [
    [0, 0, 0, 1],
    [0, 2, 1, 1],
    [0, 0],
    [0, 1, 0, 1.3],
  ])
    assert.throws(() => replay(2, sequence, "split"));
  assert.throws(() => explore(6, "cas"));
});
test("known determinants survive cancellation at 2^27 with three distinct points", () => {
  for (const k of [-1, 0, 1]) {
    const t = nearLine(k),
      r = orient(t),
      [left, right] = exactProducts(t);
    assert.equal(r.determinant, 0);
    assert.equal(r.sign, k);
    assert.equal(left - right, BigInt(k));
    assert.equal(r.path, "exact");
    assert.equal(shoelace(t), BigInt(k));
  }
  const ordinaryResult = orient(ordinary);
  assert.equal(ordinaryResult.determinant, 11);
  assert.equal(ordinaryResult.path, "filtered");
});
test("orientation is translation invariant and alternating, including the coordinate limits", () => {
  const edge = [
    [-1e9, -1e9],
    [1e9, -1e9],
    [-1e9, 1e9],
  ];
  assert.equal(shoelace(edge), 4_000_000_000_000_000_000n);
  for (const t of [
    edge,
    ordinary,
    nearLine(-1),
    nearLine(1),
    [
      [1, 1],
      [1, 1],
      [3, 9],
    ],
  ]) {
    const [a, b, c] = t,
      r = orient(t);
    assert.equal(orient([b, c, a]).sign, r.sign);
    assert.equal(orient([a, c, b]).sign, -r.sign || 0);
    assert.equal(
      BigInt(r.sign),
      shoelace(t) === 0n ? 0n : shoelace(t) > 0n ? 1n : -1n,
    );
  }
  const moved = nearLine(1).map(([x, y]) => [x - 666, y + 173]);
  assert.equal(orient(moved).sign, 1);
});
test("out of contract coordinates and seeds fail explicitly", () => {
  for (const v of [1e9 + 1, NaN, Infinity, -1e9 - 1, 0.5])
    assert.throws(() =>
      orient([
        [0, 0],
        [1, 0],
        [0, v],
      ]),
    );
  for (const s of [-1, 3.5, 2 ** 32]) assert.throws(() => verifyKernel(s));
});
test("the certified predicate matches the independent oracle on reproducible corpora", () => {
  for (const seed of [0, 42, 0xffffffff]) {
    const result = verifyKernel(seed);
    assert.equal(result.tested, 15625 + 8192);
    assert.equal(result.disagreements, 0);
    assert.ok(result.naiveMisses > 0);
    assert.ok(result.fallbacks > result.naiveMisses);
    assert.deepEqual(verifyKernel(seed), result);
  }
});
