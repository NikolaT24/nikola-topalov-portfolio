import test from "node:test";
import assert from "node:assert/strict";
import {
  createSeatHistory,
  updateSeat,
  querySeats,
  compareSeats,
} from "../src/structures/persistent.ts";

const seats = [1, 2, 3, 4, 5, 6, 7, 8];

function occupied(mask) {
  return seats.filter((seat) => (mask & (1 << (seat - 1))) !== 0);
}

function nodes(root) {
  return root.left ? [root, ...nodes(root.left), ...nodes(root.right)] : [root];
}

test("all 9,216 occupancy range queries match an array and a disjoint interval cover", () => {
  for (let mask = 0; mask < 256; mask++) {
    const taken = occupied(mask);
    const root = createSeatHistory(taken)[0].root;
    const index = new Map(nodes(root).map((n) => [n.id, n]));
    for (const lo of seats)
      for (const hi of seats.slice(lo - 1)) {
        const result = querySeats(root, lo, hi);
        const cover = result.coveredIds.map((id) => index.get(id));
        assert.equal(
          result.sum,
          taken.filter((s) => lo <= s && s <= hi).length,
        );
        assert.deepEqual(
          cover.flatMap((n) => seats.slice(n.lo - 1, n.hi)),
          seats.slice(lo - 1, hi),
        );
        assert.equal(
          cover.reduce((sum, n) => sum + n.sum, 0),
          result.sum,
        );
        assert.equal(result.visitedIds[0], root.id);
        assert.equal(result.visitedIds.length, new Set(result.visitedIds).size);
        for (const id of result.visitedIds) {
          const n = index.get(id);
          assert.ok(n.lo <= hi && lo <= n.hi);
          if (cover.includes(n)) {
            assert.ok(!n.left || !result.visitedIds.includes(n.left.id));
            assert.ok(!n.right || !result.visitedIds.includes(n.right.id));
          } else {
            assert.ok(n.lo < lo || n.hi > hi);
          }
        }
        assert.ok(
          result.coveredIds.every((id) => result.visitedIds.includes(id)),
        );
      }
  }
});

test("4,096 reserve/release attempts preserve all old roots and copy only the actual changed path", () => {
  for (let mask = 0; mask < 256; mask++) {
    const taken = occupied(mask);
    const history = createSeatHistory(taken);
    const original = nodes(history[0].root);
    for (const seat of seats)
      for (const reserved of [false, true]) {
        const result = updateSeat(history, 0, seat, reserved);
        const didChange = taken.includes(seat) !== reserved;
        assert.equal(result.changed, didChange);
        assert.equal(history.length, 1);
        if (!didChange) {
          assert.equal(result.history, history);
          assert.equal(result.version, history[0]);
          continue;
        }
        assert.equal(result.history[0], history[0]);
        const next = nodes(result.version.root);
        const shared = next.filter((n) => original.includes(n));
        const copied = next.filter((n) => !original.includes(n));
        assert.equal(result.version.parent, 0);
        assert.equal(result.version.id, 1);
        assert.equal(result.version.seat, seat);
        assert.equal(result.version.occupied, reserved);
        assert.equal(copied.length, 4);
        assert.ok(copied.every((n) => n.lo <= seat && seat <= n.hi));
        assert.deepEqual(
          result.version.copiedIds,
          copied.map((n) => n.id),
        );
        assert.ok(
          copied.every((n) => !original.some((old) => old.id === n.id)),
        );
        assert.equal(result.version.sharedCount, shared.length);
        assert.equal(shared.length, 11);
        assert.equal(
          result.version.root.sum,
          taken.length + (reserved ? 1 : -1),
        );
        assert.deepEqual(
          seats.filter((s) => querySeats(result.version.root, s, s).sum),
          occupied(mask ^ (1 << (seat - 1))),
        );
        assert.deepEqual(
          seats.filter((s) => querySeats(history[0].root, s, s).sum),
          taken,
        );
      }
  }
});

test("forks retain their parent, and a release can restore occupancy without restoring identity", () => {
  const initial = createSeatHistory([2, 5]);
  const first = updateSeat(initial, 0, 3, true);
  const second = updateSeat(first.history, 0, 6, true);
  const third = updateSeat(second.history, first.version.id, 3, false);
  const versions = third.history;
  assert.deepEqual(
    versions.map((v) => v.parent),
    [null, 0, 0, 1],
  );
  assert.deepEqual(
    versions.map((v) => v.root.sum),
    [2, 3, 3, 2],
  );
  assert.equal(versions[1].root.right, versions[0].root.right);
  assert.equal(versions[2].root.left, versions[0].root.left);
  assert.notEqual(versions[3].root, versions[0].root);
  for (const a of versions)
    for (const b of versions) {
      const diff = compareSeats(a.root, b.root);
      const allA = nodes(a.root);
      const allB = nodes(b.root);
      assert.deepEqual(
        diff.changedSeats,
        seats.filter(
          (s) => querySeats(a.root, s, s).sum !== querySeats(b.root, s, s).sum,
        ),
      );
      const actualShared = allA.filter((n) => allB.includes(n));
      assert.equal(diff.sharedNodes, actualShared.length);
      const covered = diff.sharedSubtrees.flatMap((id) =>
        nodes(allA.find((n) => n.id === id)),
      );
      assert.deepEqual(new Set(covered), new Set(actualShared));
      assert.equal(covered.length, actualShared.length);
    }
  assert.deepEqual(
    compareSeats(versions[1].root, versions[2].root).changedSeats,
    [3, 6],
  );
  assert.deepEqual(
    compareSeats(versions[0].root, versions[3].root).changedSeats,
    [],
  );
  assert.equal(
    compareSeats(versions[0].root, versions[3].root).sharedNodes,
    11,
  );
});

test("rejects invalid seats, versions and ranges and preserves instrumented snapshots", () => {
  const history = createSeatHistory([3, 3]);
  const root = history[0].root;
  assert.equal(root.sum, 1);
  for (const bad of [0, 9, 1.3, NaN]) {
    assert.throws(() => createSeatHistory([bad]), RangeError);
    assert.throws(() => updateSeat(history, 0, bad, true), RangeError);
    assert.throws(() => querySeats(root, 1, bad), RangeError);
  }
  for (const id of [-1, 1, 0.5, NaN])
    assert.throws(() => updateSeat(history, id, 1, true), RangeError);
  assert.throws(() => updateSeat(history, 0, 1, "yes"), TypeError);
  assert.throws(() => querySeats(root, 4, 3), RangeError);
  assert.throws(() => querySeats(root.left, 4, 5), RangeError);
  assert.throws(() => compareSeats(root.left, root.right), RangeError);
  assert.throws(() => {
    root.left.sum = 7;
  }, TypeError);
  assert.throws(() => {
    history.push(history[0]);
  }, TypeError);
  const independentlyBuilt = createSeatHistory([3])[0].root;
  assert.equal(compareSeats(root, independentlyBuilt).sharedNodes, 0);
});
