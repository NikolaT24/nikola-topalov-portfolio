import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { analyze } from "../src/checker.ts";
import { exchange, replica } from "./server.mjs";

// Retries are allowed only for readiness and the out-of-band barrier.
// Each measured operation makes one HTTP request, without an application retry.
async function waitFor(probe, signal) {
  while (!signal.aborted) {
    if (await probe()) return;
    await delay(20, undefined, { signal });
  }
  signal.throwIfAborted();
}

export async function trial({ east, west }, policy) {
  assert.ok(["local", "primary"].includes(policy));
  const deadline = AbortSignal.timeout(15_000);
  const path = "/v1/registers/" + policy;
  const gate = "/lab/gate/" + policy;
  const call = (host, route, method) => exchange(host, route, method, deadline);
  const initial = await call(east, path);
  assert.equal(initial.value, 0);
  assert.equal((await call(west, path)).value, 0);

  // The recorder is the only clock. Even a coarsely timed VM produces a
  // strict order of the client's invocation and completion events.
  let clock = 0;
  async function record(id, kind, target) {
    const start = clock++;
    const { value } = await call(
      target,
      path,
      kind === "write" ? "PUT" : "GET",
    );
    const end = clock++;
    return { id, kind, value, start, end };
  }
  async function observers() {
    await waitFor(
      async () => (await call(east, gate)).phase === "pending",
      deadline,
    );
    const a = await record("A", "read", east);
    const b = await record("B", "read", west);
    assert.equal((await call(east, gate, "POST")).released, true);
    return [a, b];
  }
  const [write, reads] = await Promise.all([
    record("W", "write", east),
    observers(),
  ]);
  assert.equal(write.value, 1);
  assert.equal(write.end, 5);
  assert.equal((await call(east, gate)).phase, "complete");
  assert.equal((await call(west, path)).value, 1);
  const trace = { initial: initial.value, ops: [write, ...reads] };
  const analysis = analyze(trace);
  assert.deepEqual(
    reads.map((op) => op.value),
    [1, policy === "local" ? 0 : 1],
  );
  assert.equal(analysis.legal, policy === "primary");
  assert.equal(analysis.cost, policy === "primary" ? 0 : 1);
  return { policy, trace, analysis };
}

export async function withLocalPair(run, gateMs) {
  const hosts = {};
  const servers = [];
  try {
    for (const [role, peer] of [
      ["east", "west"],
      ["west", "east"],
    ]) {
      const server = replica(role, () => hosts[peer], gateMs);
      servers.push(server);
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      hosts[role] = "http://127.0.0.1:" + server.address().port;
    }
    return await run(hosts);
  } finally {
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  }
}

async function run(hosts) {
  const deadline = AbortSignal.timeout(45_000);
  await waitFor(async () => {
    try {
      for (const [role, origin] of Object.entries(hosts)) {
        const state = await exchange(origin, "/ready", "GET", deadline);
        if (state.role !== role) return false;
      }
      return true;
    } catch {
      return false;
    }
  }, deadline);
  for (const policy of ["local", "primary"]) {
    console.log(JSON.stringify(await trial(hosts, policy)));
  }
}

if (import.meta.main) {
  if (process.argv.length === 2) await withLocalPair(run);
  else if (process.argv.length === 3 && process.argv[2] === "--cluster")
    await run({ east: "http://east:8080", west: "http://west:8080" });
  else throw new Error("Usage: node lab/driver.mjs [--cluster]");
}
