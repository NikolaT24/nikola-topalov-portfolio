import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  benchmarkPanel,
  benchmarkHighlight,
} from "../scripts/eventy-benchmark.mjs";

const download = (name) =>
  readFileSync(new URL("../public/downloads/" + name, import.meta.url));
const data = JSON.parse(download("eventy-batch-results.json"));

test("the Eventy chart uses the recorded process medians for both revisions", () => {
  const panel = benchmarkPanel();
  for (const [name, commit] of Object.entries(data.revisions)) {
    assert.match(commit, /^[0-9a-f]{40}$/);
    assert.ok(panel.includes(commit.slice(0, 7)));
    const runs = data.rawMedianNs[name];
    assert.equal(runs.length, data.pairedRuns);
    for (const run of runs) {
      assert.equal(run.length, data.sizes.length);
      assert.ok(run.every((n) => Number.isSafeInteger(n) && n > 0));
    }
    const medians = data.sizes.map(
      (_, i) =>
        runs.map((run) => run[i]).sort((a, b) => a - b)[
          Math.floor(runs.length / 2)
        ],
    );
    assert.deepEqual(medians, data.medianNs[name]);
  }
  assert.notEqual(data.revisions.original, data.revisions.patched);
  const last = data.sizes.length - 1;
  const speedup = data.medianNs.original[last] / data.medianNs.patched[last];
  assert.ok(panel.includes(speedup.toFixed(1) + "×"));
  assert.equal(
    benchmarkHighlight.size,
    data.sizes[last].toLocaleString("en-US"),
  );
});

test("the Eventy implementation, seating checks and benchmark match their recorded inputs", () => {
  for (const [filename, expected] of [
    ["SeatingPlan.cpp", data.implementationSha256],
    ["eventy-reservations-check.cpp", data.checksSha256],
    ["eventy-batch-benchmark.cpp", data.runnerSha256],
  ]) {
    assert.equal(
      createHash("sha256").update(download(filename)).digest("hex"),
      expected,
      filename,
    );
  }
  assert.doesNotMatch(benchmarkPanel(), /\.patch\b/);
});
