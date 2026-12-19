import assert from "node:assert/strict";
import test from "node:test";
import { analyze } from "./model.ts";

const modes = ["poll", "read", "env", "subpath"];

// Independent reference implementation. Run all eleven ticks with mutable
// per-pod state instead of computing a next-poll time or a completion prefix.
function replay(mode, rollout, inputs, failures) {
  const pods = inputs.map(({ mount, phase }) => ({
    mount,
    phase,
    file: false,
    current: false,
    loaded: null,
  }));
  for (let t = 0; t <= 10; t++) {
    for (const [i, pod] of pods.entries()) {
      if (t === pod.mount) pod.file = true;
      if (mode === "read") pod.current = pod.file;
      else if ((i < 2 || mode === "poll") && t % 4 === pod.phase) {
        pod.current = pod.file;
      }
      if (rollout && t === 5 + i) pod.current = true;
      if (pod.current && pod.loaded === null) pod.loaded = t;
    }
    if (pods.some((p) => !p.current)) failures[t]++;
  }
  return pods.map(({ loaded }) => loaded);
}

function decode(index) {
  return [0, 4, 8].map((shift) => ({
    mount: ((index >> shift) & 3) + 1,
    phase: (index >> (shift + 2)) & 3,
  }));
}

function key(trace) {
  return trace.map((p) => [p.mount, p.phase].join("/")).join(",");
}

function stale(pod, cut) {
  return pod.loaded === null || pod.loaded > cut;
}

function checkWitness(trace, oracle, cut, shouldFail) {
  assert.equal(trace.length, 3);
  assert.deepEqual(
    trace.map((p) => p.loaded),
    oracle.get(key(trace)),
  );
  assert.equal(
    trace.some((p) => stale(p, cut)),
    shouldFail,
  );
  if (shouldFail && cut > 0) {
    assert.deepEqual(
      trace.map((p) => stale(p, cut)),
      [false, false, true],
    );
  }
}

for (const mode of modes) {
  for (const rollout of [false, true]) {
    test(`${mode} with rollout=${rollout} matches the tick oracle for every cut`, () => {
      const expected = Array(11).fill(0);
      const oracle = new Map();
      for (let index = 0; index < 4096; index++) {
        const input = decode(index);
        oracle.set(key(input), replay(mode, rollout, input, expected));
      }
      assert.equal(oracle.size, 4096);
      const firstZero = expected.indexOf(0);
      for (let cut = 0; cut <= 10; cut++) {
        const result = analyze(mode, cut, rollout);
        assert.equal(result.total, oracle.size);
        assert.deepEqual(result.histogram, expected);
        assert.equal(result.failed, expected[cut]);
        assert.equal(result.earliest, firstZero < 0 ? null : firstZero);

        const { passing, failing, paired } = result;
        assert.equal(passing !== null, result.failed < result.total);
        assert.equal(failing !== null, result.failed > 0);
        if (passing) checkWitness(passing, oracle, cut, false);
        if (failing) checkWitness(failing, oracle, cut, true);
        if (passing && failing) {
          // A single changed input is the minimum for distinct outcomes.
          assert.deepEqual(passing.slice(0, 2), failing.slice(0, 2));
          assert.equal(paired, mode === "poll");
          assert.equal(passing[2].mount === failing[2].mount, paired);
          assert.equal(passing[2].phase !== failing[2].phase, paired);
        } else {
          assert.equal(paired, false);
        }
      }
    });
  }
}

test("a poll on the projection tick passes while the preceding phase misses it", () => {
  const result = analyze("poll", 4, false);
  assert.equal(result.failed, 3096);
  assert.equal(result.earliest, 7);
  assert.deepEqual(result.passing[2], { mount: 4, phase: 0, loaded: 4 });
  assert.deepEqual(result.failing[2], { mount: 4, phase: 3, loaded: 7 });
});

test("environment and subPath stay pinned until replacement, even after projection", () => {
  for (const mode of ["env", "subpath"]) {
    const pinned = analyze(mode, 10, false);
    assert.equal(pinned.earliest, null);
    assert.equal(pinned.failing[2].loaded, null);
    assert.equal(analyze(mode, 6, true).failed, 4096);
    assert.equal(analyze(mode, 7, true).failed, 0);
  }
});

test("each completed rollout step removes one uncertain polling process", () => {
  const { histogram } = analyze("poll", 5, true);
  assert.equal(histogram[5], 4096 - 16 * 13 * 13);
  assert.equal(histogram[6], 4096 - 16 * 16 * 15);
  assert.equal(histogram[7], 0);
});

test("results do not alias the other witness or future calls", () => {
  const a = analyze("poll", 4, false);
  const b = analyze("poll", 4, false);
  a.passing[0].loaded = null;
  a.histogram[0] = 0;
  assert.equal(a.failing[0].loaded, 1);
  assert.equal(b.passing[0].loaded, 1);
  assert.equal(b.histogram[0], 4096);
  assert.deepEqual(analyze("poll", 4, false), b);
});

test("invalid inputs cannot be silently coerced to a successful cutover", () => {
  for (const mode of [
    null,
    undefined,
    "POLL",
    "subPath",
    "__proto__",
    ["poll"],
    {},
    0,
  ]) {
    assert.throws(() => analyze(mode, 4, false), TypeError);
  }
  for (const cut of [
    -1,
    0.1,
    11,
    NaN,
    Infinity,
    -Infinity,
    4n,
    "4",
    null,
    undefined,
    true,
    [4],
    {},
  ]) {
    assert.throws(() => analyze("poll", cut, false), RangeError);
  }
  for (const rollout of [0, 1, "false", null, undefined, [], {}]) {
    assert.throws(() => analyze("poll", 4, rollout), TypeError);
  }
});
