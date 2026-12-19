import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { analyze } from "./model.ts";
const run = (...args) =>
  spawnSync(process.execPath, ["cli.mjs", ...args], {
    cwd: import.meta.dirname,
    encoding: "utf8",
  });
test("JSON replay matches the interactive model and preserves tick zero", () => {
  for (const [mode, cut, rollout, args] of [
    ["poll", 4, false, []],
    ["read", 0, false, ["read", "0"]],
    ["subpath", 10, true, ["subpath", "10", "--rollout"]],
    ["env", 7, false, ["env", "7"]],
  ]) {
    const command = run(...args);
    assert.equal(command.status, 0, command.stderr);
    assert.deepEqual(JSON.parse(command.stdout), {
      mode,
      cut,
      rollout,
      ...analyze(mode, cut, rollout),
    });
  }
});
test("invalid arguments fail without a misleading report", () => {
  for (const args of [
    ["other"],
    ["read", "1x"],
    ["poll", "01"],
    ["poll", "11"],
    ["env", "4", "true"],
    ["env", "2", "--rollout", "extra"],
  ]) {
    const command = run(...args);
    assert.equal(command.status, 2);
    assert.equal(command.stdout, "");
    assert.match(command.stderr, /Usage:/);
  }
});
