import test from "node:test";
import assert from "node:assert/strict";
import { listTrace, treeTrace } from "../src/structures/model.ts";

function chain(nodes, head) {
  const ids = [];
  for (let id = head; id !== null; id = nodes[id].next) {
    assert.ok(nodes[id], "a pointer must reference an allocated node");
    assert.ok(!ids.includes(id), "following next must terminate");
    ids.push(id);
  }
  return ids;
}

test("reversal reuses every node and writes exactly one next field per node", () => {
  for (const values of [[], [3], [3, 5], [2, 2, 2], [9, -2, 7, 9, 0]]) {
    const frames = listTrace(Object.freeze(values));
    const first = frames[0];
    const last = frames.at(-1);
    const ids = values.map((_, index) => index);
    assert.deepEqual(chain(first.nodes, first.current), ids);
    assert.equal(first.prev, null);
    assert.equal(last.current, null);
    assert.equal(last.next, null);
    assert.deepEqual(chain(last.nodes, last.prev), ids.toReversed());
    assert.equal(last.writes, values.length);
    assert.deepEqual(
      last.nodes.map((node) => node.value),
      values,
    );
    for (let i = 0; i < values.length; i++) {
      const [before, save, link, advance] = frames.slice(3 * i, 3 * i + 4);
      assert.deepEqual(
        [save.phase, link.phase, advance.phase],
        ["save", "link", "advance"],
      );
      assert.equal(save.current, i);
      assert.equal(save.next, before.nodes[i].next);
      assert.deepEqual(save.nodes, before.nodes);
      assert.deepEqual(
        link.nodes,
        save.nodes.map((node) =>
          node.id === i ? { ...node, next: save.prev } : node,
        ),
      );
      assert.equal(link.next, save.next);
      assert.equal(link.writes, i + 1);
      assert.equal(advance.prev, link.current);
      assert.equal(advance.current, link.next);
      assert.deepEqual(
        chain(advance.nodes, advance.prev),
        ids.slice(0, i + 1).toReversed(),
      );
      assert.deepEqual(chain(advance.nodes, advance.current), ids.slice(i + 1));
    }
  }
});

function inorder(nodes, root = nodes.length ? 0 : null, seen = new Set()) {
  if (root === null) return [];
  assert.ok(!seen.has(root), "tree nodes must be visited once");
  seen.add(root);
  const node = nodes[root];
  return [
    ...inorder(nodes, node.left, seen),
    node.value,
    ...inorder(nodes, node.right, seen),
  ];
}

test("all insertion orders of four keys maintain ordering and follow the unique search path", () => {
  function permutations(keys) {
    return keys.length
      ? keys.flatMap((key, i) =>
          permutations(keys.filter((_, j) => i !== j)).map((tail) => [
            key,
            ...tail,
          ]),
        )
      : [[]];
  }
  for (const order of [[], [4], [4, 2, 4, 2], ...permutations([-2, 1, 4, 7])]) {
    const initial = [...new Set(order)].sort((a, b) => a - b);
    for (const target of [-3, -2, 0, 1, 3, 4, 6, 7, 8]) {
      for (const op of ["search", "insert"]) {
        const frames = treeTrace(order, target, op);
        const first = frames[0],
          last = frames.at(-1);
        assert.equal(first.phase, "start");
        assert.deepEqual(inorder(first.nodes), initial);
        const visits = frames.filter((frame) => frame.phase === "visit");
        let expected = first.nodes.length ? 0 : null;
        visits.forEach((frame, i) => {
          assert.equal(frame.active, expected);
          assert.equal(frame.comparisons, i + 1);
          assert.deepEqual(
            frame.path,
            visits.slice(0, i + 1).map((visit) => visit.active),
          );
          const current = frame.nodes[expected];
          expected =
            current.value === target
              ? null
              : target < current.value
                ? current.left
                : current.right;
          assert.deepEqual(frame.nodes, first.nodes);
        });
        assert.equal(expected, null);
        assert.equal(last.comparisons, visits.length);
        const found = initial.includes(target),
          created = !found && op === "insert";
        assert.equal(
          last.phase,
          op === "insert"
            ? found
              ? "duplicate"
              : "insert"
            : found
              ? "found"
              : "miss",
        );
        assert.deepEqual(
          inorder(last.nodes),
          created ? [...initial, target].sort((a, b) => a - b) : initial,
        );
        assert.equal(last.nodes.length, initial.length + Number(created));
        assert.deepEqual(last.path, [
          ...visits.map((visit) => visit.active),
          ...(created ? [last.active] : []),
        ]);
        if (found || created)
          assert.equal(last.nodes[last.active].value, target);
        else assert.equal(last.active, null);
        if (!created) assert.deepEqual(last.nodes, first.nodes);
      }
    }
  }
});
test("comparison counts expose the effect of tree shape on a lookup", () => {
  const balanced = treeTrace([4, 2, 6, 1, 3, 5, 7], 7, "search").at(-1);
  const skew = treeTrace([1, 2, 3, 4, 5, 6, 7], 7, "search").at(-1);
  assert.equal(balanced.comparisons, 3);
  assert.equal(skew.comparisons, 7);
});
test("nonfinite keys are rejected before creating a trace", () => {
  for (const value of [Infinity, -Infinity, NaN]) {
    assert.throws(() => listTrace([value]), RangeError);
    assert.throws(() => treeTrace([value], 7, "search"), RangeError);
    assert.throws(() => treeTrace([], value, "insert"), RangeError);
  }
});
