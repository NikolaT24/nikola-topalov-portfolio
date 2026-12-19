import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { trial, withLocalPair } from "./driver.mjs";
import { exchange, replica } from "./server.mjs";

const path = "/v1/registers/local";
const gate = "/lab/gate/local";
const put = {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: "1",
};

async function status(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    ...options,
  });
  await response.json();
  return response.status;
}

test("the same observed invocation order changes verdict with the route", async () => {
  await withLocalPair(async (hosts) => {
    const [local, primary] = await Promise.all([
      trial(hosts, "local"),
      trial(hosts, "primary"),
    ]);
    const timing = ({ trace }) =>
      trace.ops.map(({ id, start, end }) => [id, start, end]);
    assert.deepEqual(timing(local), [
      ["W", 0, 5],
      ["A", 1, 2],
      ["B", 3, 4],
    ]);
    assert.deepEqual(timing(primary), timing(local));
    assert.deepEqual(local.analysis.relaxed, [["A", "B"]]);
    assert.deepEqual(primary.analysis.order, ["W", "A", "B"]);
    assert.equal((await exchange(hosts.west, path)).value, 1);
    await assert.rejects(trial(hosts, "local"), assert.AssertionError);
  });
});

test("race two writers, release once and reject late requests", async () => {
  await withLocalPair(async ({ east, west }) => {
    assert.equal(await status(east + gate, { method: "POST" }), 409);
    const writes = [status(east + path, put), status(east + path, put)];
    // The losing write must return before we release the winner.
    assert.equal(await Promise.race(writes), 409);
    assert.equal((await exchange(east, gate)).phase, "pending");
    assert.equal((await exchange(east, path)).value, 1);
    assert.equal((await exchange(west, path)).value, 0);
    const releases = await Promise.all(
      [1, 2].map(() => status(east + gate, { method: "POST" })),
    );
    assert.deepEqual(releases.sort(), [202, 409]);
    assert.deepEqual((await Promise.all(writes)).sort(), [200, 409]);
    assert.equal((await exchange(west, path)).value, 1);
    assert.equal(await status(east + path, put), 409);
    assert.equal(await status(west + "/lab/replicate/local", put), 409);
  });
});

test("a missing gate release expires and invalidates the run", async () => {
  await withLocalPair(async ({ east, west }) => {
    assert.equal(await status(east + path, put), 504);
    assert.equal((await exchange(east, gate)).phase, "failed");
    assert.equal(await status(east + gate, { method: "POST" }), 409);
    assert.equal(await status(east + path), 503);
    assert.equal((await exchange(west, path)).value, 0);
  }, 30);
});

test("unknown routes, wrong roles, malformed bodies and replayed actions cannot advance the trial", async () => {
  assert.throws(() => replica("north", () => ""), /Unknown role/);
  await withLocalPair(async ({ east, west }) => {
    assert.equal(await status(west + path, put), 405);
    assert.equal(await status(west + gate, { method: "POST" }), 404);
    assert.equal(await status(east + "/lab/replicate/local", put), 404);
    assert.equal(await status(east + gate, put), 405);
    assert.equal(await status(east + "/v1/registers/missing"), 404);
    assert.equal(await status(east + path + "?policy=primary"), 404);
    for (const body of ["", "0", "2", "01", "1\n", "{}", "🚀"]) {
      assert.equal(await status(east + path, { ...put, body }), 400);
    }
    assert.equal(await status(east + path, { method: "PUT", body: "1" }), 400);
    assert.equal(
      await status(east + path, {
        ...put,
        headers: { ...put.headers, "content-encoding": "gzip" },
      }),
      400,
    );
    assert.equal((await exchange(east, gate)).phase, "initial");
    assert.equal((await exchange(west, path)).value, 0);
  });
});

test("a refused replication does not acknowledge the write", async () => {
  await withLocalPair(async ({ east, west }) => {
    // Preload the replica to force a conflicting delivery.
    await exchange(west, "/lab/replicate/local", "PUT");
    const write = status(east + path, put);
    const signal = AbortSignal.timeout(2500);
    while ((await exchange(east, gate, "GET", signal)).phase !== "pending")
      await delay(5, undefined, { signal });
    await exchange(east, gate, "POST");
    assert.equal(await write, 502);
    assert.equal((await exchange(east, gate)).phase, "failed");
    assert.equal(await status(east + path), 503);
  });
});
