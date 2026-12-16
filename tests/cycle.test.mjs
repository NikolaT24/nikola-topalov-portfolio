import test from "node:test";
import assert from "node:assert/strict";
import { cycleExperiment } from "../src/structures/cycle.ts";

// Independent O(n)-space oracle. It detects a repeated allocation, even if the
// same payload appeared several times earlier in the walk.
function visitByAddress(nodes) {
  const visits = new Map();
  let pointer = nodes.length ? 0 : null;
  while (pointer !== null && !visits.has(pointer)) {
    visits.set(pointer, visits.size);
    pointer = nodes[pointer].next;
  }
  return {
    entry: pointer,
    period: pointer === null ? 0 : visits.size - visits.get(pointer),
  };
}

function checkWitness(run, nodes, expected) {
  const { entry, period, detectionReads, recoveryReads, frames } = run;
  assert.deepEqual({ entry, period }, expected);
  assert.equal(frames[0].reads, 0);
  assert.equal(frames.at(-1).phase, "done");
  const totals = { detect: 0, recover: 0 };
  for (const [i, frame] of frames.entries()) {
    const before = frames[i - 1];
    if (!before) continue;
    const edge = frame.edge;
    if (edge) {
      // A paid transition must be exactly the indicated successor load.
      assert.equal(before[edge.pointer], edge.from);
      assert.equal(nodes[edge.from].next, edge.to);
      assert.equal(frame[edge.pointer], edge.to);
      const other = edge.pointer === "first" ? "second" : "first";
      assert.equal(frame[other], before[other]);
      assert.equal(frame.reads, before.reads + 1);
      totals[frame.phase]++;
    } else {
      assert.equal(frame.reads, before.reads);
    }
    assert.ok(
      [frame.first, frame.second].every((id) => id === null || nodes[id]),
    );
  }
  assert.deepEqual(totals, { detect: detectionReads, recover: recoveryReads });
  assert.equal(frames.at(-1).reads, detectionReads + recoveryReads);
  if (entry !== null) {
    // Recovery advances two pointers through the prefix and one around a period.
    assert.equal(recoveryReads, 2 * entry + period);
    assert.equal(frames.at(-1).first, entry);
    assert.equal(frames.at(-1).second, entry);
  } else {
    assert.equal(recoveryReads, 0);
  }
}

test("all 55 bounded topologies agree with an independent address-set oracle; every charged read follows a real edge", () => {
  let checked = 0;
  for (let size = 0; size <= 9; size++) {
    for (const join of [null, ...Array.from({ length: size }, (_, i) => i)]) {
      const experiment = cycleExperiment(size, join);
      const expected = visitByAddress(experiment.nodes);
      checkWitness(experiment.floyd, experiment.nodes, expected);
      checkWitness(experiment.brent, experiment.nodes, expected);
      checked++;
    }
  }
  assert.equal(checked, 55);
});

test("detection counters match a hand trace of the default five-link cycle", () => {
  const { nodes, floyd, brent } = cycleExperiment();
  assert.equal(nodes.length, 8);
  assert.equal(nodes.at(-1).next, 3);
  assert.ok(new Set(nodes.map((n) => n.value)).size < nodes.length);
  assert.equal(floyd.detectionReads, 15);
  assert.equal(brent.detectionReads, 12);
  assert.equal(floyd.entry, 3);
  assert.equal(brent.period, 5);
});

test("invalid sizes and links are rejected before traversal", () => {
  for (const [size, join] of [
    [-1, null],
    [10, null],
    [2.5, null],
    [NaN, null],
    [0, 0],
    [4, -1],
    [4, 4],
    [4, 1.2],
    [4, Infinity],
    [4, "2"],
  ])
    assert.throws(() => cycleExperiment(size, join), RangeError);
});
