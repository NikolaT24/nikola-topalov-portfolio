import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import incident from "../examples/incident.json" with { type: "json" };

function run(args, input = "") {
  const result = spawnSync(process.execPath, ["review.mjs", ...args], {
    cwd: new URL("../", import.meta.url),
    input,
    encoding: "utf8",
    timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

const suggested = '{"order":["B","W","A"]}';
const impossible = '{"order":null}';
function check(name, answer, expected, reason) {
  const { status, stdout, stderr } = run(["check", name], answer);
  assert.equal(status, expected, stderr);
  const { review, analysis } = JSON.parse(stdout);
  assert.deepEqual(review, { valid: status === 0, reason });
  return analysis;
}

test("the prompt includes the complete synthetic history and no answer key", () => {
  const { status, stdout } = run(["prompt", "incident"]);
  assert.equal(status, 0);
  assert.match(stdout, /X.end <= Y.start/);
  assert.doesNotMatch(stdout, /"relaxed"|"cost"|"legal"/);
  assert.deepEqual(JSON.parse(stdout.trim().split("\n").at(-1)), incident);
});

test("a plausible value-only order violates the incident timeline", () => {
  const analysis = check("incident", suggested, 1, "time");
  assert.deepEqual(analysis.relaxed, [["A", "B"]]);
  assert.equal(analysis.cost, 1);
  assert.equal(
    check("incident", impossible, 0, "impossibility-confirmed").legal,
    false,
  );
});

test("with overlapping reads the same suggestion is legal", () => {
  const analysis = check("overlap", suggested, 0, "ok");
  assert.equal(analysis.cost, 0);
  assert.deepEqual(
    check("overlap", impossible, 1, "impossibility-refuted").order,
    ["B", "W", "A"],
  );
});

test("an unwritten value stays impossible even if all real-time constraints are dropped", () => {
  assert.equal(
    check("unwritten", impossible, 0, "impossibility-confirmed").cost,
    null,
  );
  check("unwritten", '{"order":["W","A","B"]}', 1, "value");
});

test("bad permutations are refuted, malformed and oversized replies are rejected", () => {
  check("incident", '{"order":["B","B","W"]}', 1, "permutation");
  for (const text of [
    "",
    "null",
    "{}",
    '{"order":true}',
    '{"order":[1]}',
    '{"order":null,"order":null}',
    '{"order":null,"evidence":"private"}',
    '{"order":["<script>"]}',
    " ".repeat(512) + impossible,
    "Here is my answer. " + suggested,
    Buffer.from([255]),
  ]) {
    const { status, stdout, stderr } = run(["check", "incident"], text);
    assert.equal(status, 2);
    assert.equal(stdout, "");
    assert.doesNotMatch(stderr, /private|script|stack/i);
  }
});

test("no path, URL or unrecognized example can be sent to a reviewer", () => {
  for (const args of [
    ["prompt", "../arbitrary.json"],
    ["prompt", "constructor"],
    ["check", "incident", "extra"],
    ["missing"],
  ]) {
    const { status, stdout } = run(args);
    assert.equal(status, 2);
    assert.equal(stdout, "");
  }
});
