import test from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  validate,
  verify,
  parseTraceJSON,
  TraceFormatError,
} from "../src/checker.ts";

const read = (id, value, start, end) => ({
  id,
  kind: "read",
  value,
  start,
  end,
});
const write = (id, value, start, end) => ({
  id,
  kind: "write",
  value,
  start,
  end,
});
const history = (...ops) => ({ initial: 0, ops });

test("wire format ignores punctuation in strings and tracks distinct object scopes", () => {
  const text = JSON.stringify({
    "a:b": ['"{ .2 } 1E3', '", "id": -1e-3', { id: 4 }, { id: 5 }],
    "{}": "1.0",
    '"': 12,
  });
  assert.deepEqual(parseTraceJSON(text), JSON.parse(text));
  assert.throws(
    () => parseTraceJSON(String.raw`{"a:b":1,"a\u003ab":2}`),
    TraceFormatError,
  );
  assert.throws(() => parseTraceJSON('{"x":1e-500}'), TraceFormatError);
  assert.throws(() => parseTraceJSON('{"x":1.0,}'), SyntaxError);
});

test("two individually plausible reads disprove atomicity together", () => {
  const w = write("W", 1, 0, 9);
  const a = read("A", 1, 1, 4);
  const b = read("B", 0, 4, 8);
  assert.equal(analyze(history(w, a)).legal, true);
  assert.equal(analyze(history(w, b)).legal, true);
  const trace = history(w, a, b);
  const report = analyze(trace);
  assert.equal(report.legal, false);
  assert.equal(report.cost, 1);
  assert.deepEqual(report.order, ["B", "W", "A"]);
  assert.deepEqual(report.relaxed, [["A", "B"]]);
  assert.deepEqual(verify(trace, report.order), {
    valid: false,
    reason: "time",
  });
  assert.deepEqual(verify(trace, ["W", "A", "B"]), {
    valid: false,
    reason: "value",
  });

  // Touching endpoints impose precedence. One tick of overlap removes it.
  b.start--;
  const overlap = analyze(trace);
  assert.equal(overlap.legal, true);
  assert.equal(overlap.cost, 0);
  assert.deepEqual(overlap.order, report.order);
  assert.deepEqual(overlap.relaxed, []);
  assert.deepEqual(verify(trace, overlap.order), { valid: true, reason: "ok" });
});

test("inversions count every real-time pair, including transitive ones", () => {
  const trace = history(
    read("A", 1, 0, 1),
    read("B", 1, 1, 2),
    write("W", 1, 2, 3),
    read("C", 0, 3, 4),
    read("D", 0, 4, 5),
  );
  const result = analyze(trace);
  assert.equal(result.cost, 8);
  assert.deepEqual(result.order, ["C", "D", "W", "A", "B"]);
  assert.deepEqual(result.relaxed.map((pair) => pair.join("")).sort(), [
    "AC",
    "AD",
    "AW",
    "BC",
    "BD",
    "BW",
    "WC",
    "WD",
  ]);
});

test("unknown values cannot be explained by changing the order", () => {
  for (const trace of [
    history(read("A", 1, 0, 1)),
    history(write("A", 0, 0, 2), read("B", 2, 1, 4), write("C", 1, 2, 5)),
  ]) {
    const report = analyze(trace);
    assert.equal(report.legal, false);
    assert.equal(report.order, null);
    assert.equal(report.cost, null);
    assert.deepEqual(report.relaxed, []);
  }
});

test("register value is part of the state even for identical sets of writes", () => {
  const trace = history(
    write("A", 1, 0, 3),
    write("B", 2, 0, 3),
    read("C", 1, 3, 4),
  );
  assert.deepEqual(analyze(trace).order, ["B", "A", "C"]);
  assert.equal(analyze(trace).legal, true);
  assert.equal(verify(trace, ["A", "B", "C"]).reason, "value");
  const reset = history(
    write("A", 1, 0, 1),
    read("B", 1, 1, 2),
    write("C", 0, 2, 3),
    read("D", 0, 3, 4),
  );
  assert.equal(analyze(reset).legal, true);
});

test("tie breaks use ASCII ID order and never mutate or alias input", () => {
  const limit = Number.MAX_SAFE_INTEGER;
  const ids = [
    "constructor",
    "toString",
    "A1",
    "A-",
    "A_",
    "z",
    "A",
    "a",
    "A123456789012345",
  ];
  const trace = Object.freeze({
    initial: limit,
    ops: Object.freeze(
      ids.map((id) => Object.freeze(read(id, limit, limit - 1, limit))),
    ),
  });
  const result = analyze(trace);
  assert.deepEqual(result.order, [...ids].sort());
  assert.deepEqual(
    analyze({ ...trace, ops: [...trace.ops].reverse() }),
    result,
  );
  assert.deepEqual(
    trace.ops.map((x) => x.id),
    ids,
  );
  assert.equal(verify(trace, result.order).valid, true);
  const copy = validate(trace);
  copy.ops[0].id = "Changed";
  assert.equal(trace.ops[0].id, "constructor");
  result.order.pop();
  assert.equal(analyze(trace).order.length, ids.length);
});

test("reject non-permutations before checking time or values", () => {
  const trace = history(write("A", 3, 1, 2), read("B", 3, 3, 4));
  for (const bad of [
    null,
    false,
    1,
    {},
    "AB",
    [],
    ["A"],
    ["A", "B", "C"],
    ["A", "A"],
    ["B", "b"],
    ["B", null],
    ["A", ["B"]],
    Array(2),
    ["B", , "A"],
    ["B", "__proto__"],
    Object.assign(["A", "B"], { extra: 0 }),
  ]) {
    assert.deepEqual(verify(trace, bad), {
      valid: false,
      reason: "permutation",
    });
  }
  assert.equal(verify(trace, ["B", "A"]).reason, "time");
  assert.equal(verify(trace, Object.freeze(["A", "B"])).valid, true);
});

test("validate untrusted JSON without coercion, accessors or inherited fields", () => {
  const a = read("A", 0, 0, 1);
  const trace = history(a);
  const huge = Array.from({ length: 13 }, (_, i) => ({ ...a, id: "A" + i }));
  const bad = [
    null,
    undefined,
    [],
    true,
    "",
    {},
    { ops: [a] },
    { initial: 0 },
    { ...trace, extra: true },
    { initial: 0, ops: null },
    history(),
    history(...huge),
    history(a, a),
    history(null),
    history([]),
    history(""),
    history(Object.create(a)),
    history({ ...a, extra: false }),
    history({ ...a, kind: "Read" }),
    history({ ...a, kind: "delete" }),
    history({ ...a, end: 0 }),
    history({ ...a, start: 2 }),
    JSON.parse('{"initial":0,"ops":[],"__proto__":{}}'),
    { ...trace, ops: Array(2) },
    { ...trace, ops: Object.assign([a], { extra: true }) },
    history({
      ...a,
      get id() {
        assert.fail("getter called");
      },
    }),
    {
      ...trace,
      ops: Object.defineProperty([a], "0", {
        get() {
          assert.fail("getter called");
        },
      }),
    },
  ];
  for (const id of [
    "",
    1,
    "-",
    "_a",
    "7A",
    "A B",
    "a.b",
    "A\n",
    "Ａ",
    "ß",
    "A1234567890123456",
    ["Q"],
  ])
    bad.push(history({ ...a, id }));
  for (const value of [
    -1,
    0.5,
    NaN,
    Infinity,
    -Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    "2",
    undefined,
    null,
    false,
    1n,
  ]) {
    bad.push({ ...trace, initial: value });
    for (const key of ["start", "end", "value"])
      bad.push(history({ ...a, [key]: value }));
  }
  for (const sample of bad) {
    for (const run of [validate, analyze, verify])
      assert.throws(() => run(sample, ["A"]), TypeError);
  }
});

test("twelve operations are bounded by subsets and register values", () => {
  const trace = history(
    ...Array.from({ length: 12 }, (_, i) =>
      write("W" + String(12 - i).padStart(2, "0"), i + 1, i, i + 1),
    ),
  );
  const result = analyze(trace);
  assert.equal(result.cost, 0);
  assert.deepEqual(
    result.order,
    trace.ops.map((op) => op.id),
  );
  assert.ok(result.states > 0 && result.states <= 13 * 2 ** 12);
  trace.ops[11] = read("X", 42, 11, 12);
  const impossible = analyze(trace);
  assert.equal(impossible.cost, null);
  assert.ok(impossible.states > 0 && impossible.states <= 13 * 2 ** 12);
});

// Independent factorial oracle. Insert each index at every position, replay
// whole candidate orders and compare timestamps only after all reads match.
function permutations(n) {
  let orders = [[]];
  for (let i = 0; i < n; i++)
    orders = orders.flatMap((seq) =>
      Array.from({ length: i + 1 }, (_, j) => [
        ...seq.slice(0, j),
        i,
        ...seq.slice(j),
      ]),
    );
  return orders;
}
const allOrders = Array.from({ length: 8 }, (_, n) => permutations(n));

function reference(trace, checkEveryProposal) {
  let best = null;
  for (const indices of allOrders[trace.ops.length]) {
    const seq = indices.map((i) => trace.ops[i]);
    let value = trace.initial;
    let correct = true;
    for (const op of seq) {
      if (op.kind === "write") value = op.value;
      else if (value !== op.value) correct = false;
    }
    if (!correct && !checkEveryProposal) continue;
    const inversions = [];
    for (const a of trace.ops)
      for (const b of trace.ops)
        if (a.end <= b.start && seq.indexOf(a) > seq.indexOf(b))
          inversions.push([a.id, b.id]);
    const ids = seq.map((op) => op.id);
    if (checkEveryProposal) {
      const expected = inversions.length ? "time" : correct ? "ok" : "value";
      assert.equal(verify(trace, ids).reason, expected);
    }
    if (!correct) continue;
    if (
      !best ||
      inversions.length < best.cost ||
      (inversions.length === best.cost && ids.join(",") < best.order.join(","))
    )
      best = { cost: inversions.length, order: ids, relaxed: inversions };
  }
  return best ?? { cost: null, order: null, relaxed: [] };
}

function compare(trace, checkEveryProposal = false) {
  const oracle = reference(trace, checkEveryProposal);
  const result = analyze(trace);
  assert.equal(result.cost, oracle.cost);
  assert.equal(result.legal, oracle.cost === 0);
  assert.deepEqual(result.order, oracle.order);
  assert.deepEqual(result.relaxed.sort(), oracle.relaxed.sort());
  if (result.order)
    assert.equal(verify(trace, result.order).valid, result.legal);
}

test("all 3,456 three-call binary histories match factorial replay", () => {
  const cases = [];
  for (const [start, end] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ])
    for (const make of [read, write])
      for (const value of [0, 1])
        cases.push((id) => make(id, value, start, end));
  for (const initial of [0, 1])
    for (const c of cases)
      for (const b of cases)
        for (const a of cases)
          compare({ initial, ops: [c("C"), b("B"), a("A")] }, true);
});

test("seeded multi-writer histories match every permutation through seven calls", () => {
  let seed = 0x5ca1ab1e;
  function next(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  }
  for (let n = 4; n <= 7; n++) {
    for (let k = 0; k < 64; k++) {
      const initial = next(3);
      const ops = Array.from({ length: n }, (_, i) => {
        const start = next(9);
        return (next(2) ? read : write)(
          "R" + (n - i),
          next(3),
          start,
          start + 1 + next(5),
        );
      });
      compare({ initial, ops });
    }
  }
});
