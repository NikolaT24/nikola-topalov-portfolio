import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createProbe } from "./probe.mjs";

const OLD = "demo-copper";
const NEW = "demo-iris";
const startup = {
  volume: "old",
  loaded: "old",
  environment: "old",
  subPath: "old",
};
const projected = { ...startup, volume: "new" };
const reloaded = { ...projected, loaded: "new" };

// Replacing a symlink models a new projected directory. A hard link keeps
// the pinned file on its original inode, as a file bind mount would.
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "keyframe-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let n = 0;
  function project(raw) {
    const next = join(dir, String(n++));
    mkdirSync(next);
    if (raw !== undefined) writeFileSync(join(next, "marker"), raw);
    symlinkSync(next, join(dir, "next"), "dir");
    renameSync(join(dir, "next"), join(dir, "live"));
  }
  function pin() {
    rmSync(join(dir, "pinned"), { force: true });
    linkSync(join(dir, "live", "marker"), join(dir, "pinned"));
  }
  project(OLD);
  pin();
  return { dir, project, pin };
}

test("rotation, application reload and Pod replacement are distinct events", (t) => {
  const { dir, project, pin } = fixture(t);
  const old = createProbe(dir, OLD);
  assert.deepEqual(old.sample(), startup);
  project(NEW);
  assert.deepEqual(old.sample(), projected);
  assert.equal(old.reload(), true);
  assert.deepEqual(old.sample(), reloaded);
  pin();
  assert.deepEqual(createProbe(dir, NEW).sample(), {
    volume: "new",
    loaded: "new",
    environment: "new",
    subPath: "new",
  });
});

test("a reload before projection can succeed while leaving the cache stale", (t) => {
  const { dir, project } = fixture(t);
  const probe = createProbe(dir, OLD);
  assert.equal(probe.reload(), true);
  project(NEW);
  assert.deepEqual(probe.sample(), projected);
});

test("invalid input and missing files cannot displace the last valid cache", (t) => {
  const { dir, project } = fixture(t);
  const probe = createProbe(dir, OLD);
  for (const raw of [undefined, "", NEW + "\n", "arbitrary text"]) {
    project(raw);
    assert.equal(probe.reload(), false);
    assert.deepEqual(probe.sample(), {
      ...startup,
      volume: raw === undefined ? "unavailable" : "unknown",
    });
  }
  project(NEW);
  assert.equal(probe.reload(), true);
  assert.deepEqual(probe.sample(), reloaded);
});

test("recover a missing or unknown startup marker on reload", (t) => {
  for (const [raw, state] of [
    [undefined, "unavailable"],
    ["not a marker", "unknown"],
  ]) {
    const { dir, project } = fixture(t);
    project(raw);
    const probe = createProbe(dir, OLD);
    assert.deepEqual(probe.sample(), {
      ...startup,
      volume: state,
      loaded: state,
    });
    assert.equal(probe.reload(), false);
    project(NEW);
    assert.deepEqual(probe.sample(), { ...projected, loaded: state });
    assert.equal(probe.reload(), true);
    assert.deepEqual(probe.sample(), reloaded);
    project(undefined);
    assert.equal(probe.reload(), false);
    assert.deepEqual(probe.sample(), { ...reloaded, volume: "unavailable" });
  }
});

test("the only fields emitted are fixed categorical observations", (t) => {
  const { dir, project, pin } = fixture(t);
  project("not a marker");
  pin();
  for (const input of ["unexpected", undefined]) {
    assert.deepEqual(createProbe(dir, input).sample(), {
      volume: "unknown",
      loaded: "unknown",
      environment: "unknown",
      subPath: "unknown",
    });
  }
});

test(
  "the container entrypoint observes an atomic swap and handles SIGHUP",
  {
    timeout: 10000,
  },
  async (t) => {
    const { dir, project } = fixture(t);
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL("./probe.mjs", import.meta.url))],
      {
        cwd: dir,
        env: { INJECTED_MARKER: OLD },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    t.after(() => child.kill("SIGKILL"));
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr += chunk;
    });
    const lines = createInterface({ input: child.stdout })[
      Symbol.asyncIterator
    ]();
    async function expect(expected) {
      const { done, value } = await lines.next();
      assert.equal(done, false);
      assert.deepEqual(JSON.parse(value), expected);
    }
    await expect(startup);
    project(NEW);
    await expect(projected);
    child.kill("SIGHUP");
    await expect(reloaded);
    const closed = once(child, "close");
    child.kill("SIGTERM");
    assert.deepEqual(await closed, [0, null]);
    assert.equal(stderr, "");
  },
);
