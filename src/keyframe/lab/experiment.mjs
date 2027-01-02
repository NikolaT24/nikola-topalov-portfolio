import { setTimeout as sleep } from "node:timers/promises";

export const readers = ["volume", "loaded", "environment", "subPath"];
export const policies = ["early", "deferred"];

export function summarize(samples) {
  const metrics = {};
  for (const reader of readers) {
    let failures = 0,
      errors = 0,
      first = null,
      recoveryMs = null;
    for (const { atMs, status } of samples) {
      switch (status[reader]) {
        case 401:
          failures++;
          first ??= atMs;
          break;
        case 204:
          if (first !== null) recoveryMs ??= atMs - first;
          break;
        default:
          errors++;
      }
    }
    metrics[reader] = {
      attempts: samples.length,
      failures,
      errors,
      recoveryMs,
    };
  }
  return metrics;
}

// Validate before publishing. Never pass through unrecognized fields from exec.
function pick(fields, allowed) {
  return Object.fromEntries(
    readers.map((key) => {
      if (!allowed.includes(fields[key]))
        throw new Error("Invalid observation");
      return [key, fields[key]];
    }),
  );
}

export async function trial(driver, mode, policy) {
  if (!policies.includes(policy) || !["kind", "local"].includes(mode)) {
    throw new Error("Invalid experiment");
  }
  const early = policy === "early";
  const samples = [];
  let phase = "initial";
  let origin;
  const elapsed = () => Math.round(performance.now() - origin);

  async function waitFor(reader) {
    const until = performance.now() + 180_000;
    for (;;) {
      const remaining = Math.ceil(until - performance.now());
      if (remaining <= 0) break;
      const { state } = await driver.command("state", remaining);
      const left = until - performance.now();
      if (left <= 0) break;
      if (state[reader] === "new") return;
      await sleep(Math.min(left, mode === "kind" ? 1000 : 10));
    }
    throw new Error("Reader timed out");
  }
  async function sample(stage, updated) {
    const result = await driver.command("sample");
    const atMs = elapsed();
    const state = pick(result.state, ["old", "new"]);
    const status = pick(result.status, [204, 401, "error"]);
    if (
      result.phase !== phase ||
      readers.some((r) => state[r] !== (updated.includes(r) ? "new" : "old"))
    ) {
      throw new Error("Unexpected reader state or issuer phase");
    }
    samples.push({ stage, atMs, phase, state, status });
  }

  try {
    await driver.start();
    origin = performance.now();
    await sample("startup", []);
    await driver.command("rotate");
    phase = "overlap";
    await driver.project();
    await waitFor("volume");
    await sample("projection", ["volume"]);

    if (early) {
      await driver.command("retire");
      phase = "retired";
    }
    const cutMs = early ? elapsed() : null;
    await sample("cutover", ["volume"]);
    if (mode === "local") await sleep(125);
    await driver.reload();
    await waitFor("loaded");
    await sample("reload", ["volume", "loaded"]);

    if (mode === "local") await sleep(125);
    await driver.replace();
    if (early) await driver.command("retire");
    await sample("replacement", readers);
    if (!early) await driver.command("retire");
    const retiredAtMs = cutMs ?? elapsed();
    phase = "retired";
    await sample("final", readers);

    const passed = samples.every(({ phase, state, status }) =>
      readers.every(
        (r) =>
          status[r] === (phase === "retired" && state[r] === "old" ? 401 : 204),
      ),
    );
    const metrics = summarize(samples);
    const totals = { attempts: 0, failures: 0, errors: 0 };
    for (const reader of readers) {
      for (const key of Object.keys(totals))
        totals[key] += metrics[reader][key];
    }
    return { mode, policy, retiredAtMs, passed, totals, samples, metrics };
  } finally {
    await driver.close();
  }
}
