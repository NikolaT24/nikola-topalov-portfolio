import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createApi, maxBytes, evaluate } from "../api.mjs";

const trace = {
  initial: 0,
  ops: [
    { id: "W", kind: "write", value: 1, start: 0, end: 5 },
    { id: "A", kind: "read", value: 1, start: 1, end: 2 },
    { id: "B", kind: "read", value: 0, start: 3, end: 4 },
  ],
};
const payload = JSON.stringify({ trace, order: ["B", "W", "A"] });

async function listen(t, options) {
  const api = createApi(options);
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => (api.listening ? api.drain() : undefined));
  const { port } = api.address();
  const send = (
    body = payload,
    { path = "/v1/check", method = "POST", headers = {} } = {},
  ) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: "127.0.0.1",
          port,
          path,
          method,
          agent: false,
          headers: { "Content-Type": "application/json", ...headers },
        },
        (res) => {
          let data = "";
          res.setEncoding("utf8");
          res.on("data", (chunk) => {
            data += chunk;
          });
          res.on("error", reject);
          res.on("end", () => {
            try {
              resolve({
                status: res.statusCode,
                headers: res.headers,
                body: JSON.parse(data),
              });
            } catch (error) {
              reject(error);
            }
          });
        },
      );
      req.on("error", reject);
      req.setTimeout(13_000, () => req.destroy(new Error("Timed out")));
      if (Array.isArray(body)) {
        for (const chunk of body) req.write(chunk);
        req.end();
      } else req.end(body);
    });
  const health = () => send(null, { path: "/healthz", method: "GET" });
  return { api, send, health };
}

test("real worker checks the incident and rejects a plausible but late proposal", async (t) => {
  const { send, health } = await listen(t);
  const ready = await health();
  assert.equal(ready.status, 200);
  assert.deepEqual(ready.body, { status: "ok" });
  const result = await send(payload, {
    headers: { "Content-Type": 'Application/JSON; charset="UTF-8"' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers["cache-control"], "no-store");
  assert.match(result.headers["content-type"], /application\/json/);
  const { analysis, proposal } = result.body;
  assert.equal(analysis.legal, false);
  assert.equal(analysis.cost, 1);
  assert.deepEqual(analysis.relaxed, [["A", "B"]]);
  assert.deepEqual(analysis.order, ["B", "W", "A"]);
  assert.deepEqual(proposal, { valid: false, reason: "time" });
});

test("simultaneous jobs return the right result without exchanging order or values", async (t) => {
  const { send } = await listen(t);
  const overlap = structuredClone(trace);
  overlap.ops[1].end = 4;
  const [yes, no] = await Promise.all([
    send(JSON.stringify({ trace: overlap, order: ["B", "W", "A"] })),
    send(JSON.stringify({ trace })),
  ]);
  assert.equal(yes.body.analysis.legal, true);
  assert.equal(yes.body.analysis.cost, 0);
  assert.deepEqual(yes.body.proposal, { valid: true, reason: "ok" });
  assert.equal(no.body.analysis.legal, false);
  assert.ok(!("proposal" in no.body));
  const duplicate = await send(
    JSON.stringify({ trace, order: ["B", "B", "W"] }),
  );
  assert.deepEqual(duplicate.body.proposal, {
    valid: false,
    reason: "permutation",
  });
});

test("routes, media types and malformed input fail before starting a search", async (t) => {
  let calls = 0;
  const { send } = await listen(t, {
    run: () => {
      calls++;
    },
  });
  for (const [status, error, body, options] of [
    [404, "not_found", null, { path: "/v1/check?trace=x" }],
    [405, "method", null, { path: "/healthz" }],
    [405, "method", null, { method: "GET" }],
    [
      415,
      "unsupported_media",
      payload,
      { headers: { "Content-Type": "text/plain" } },
    ],
    [
      415,
      "unsupported_media",
      payload,
      { headers: { "Content-Type": "application/json; charset=utf-16" } },
    ],
    [
      415,
      "unsupported_media",
      payload,
      { headers: { "Content-Encoding": "gzip" } },
    ],
    [400, "invalid_json", "{"],
    [400, "invalid_json", ""],
    [400, "invalid_json", Buffer.from([0x22, 0xc0, 0x22])],
    [422, "invalid_input", "null"],
    [422, "invalid_input", '{"trace":{}}'],
    [422, "invalid_input", JSON.stringify({ trace, extra: 3 })],
    [422, "invalid_input", JSON.stringify({ trace, order: "B W A" })],
    [422, "invalid_input", JSON.stringify({ trace, order: [null] })],
    [
      422,
      "invalid_input",
      JSON.stringify({ trace, order: Array(13).fill("W") }),
    ],
    [422, "invalid_input", JSON.stringify({ trace, order: ["bad id"] })],
    [
      422,
      "invalid_input",
      JSON.stringify({
        trace: { ...trace, initial: Number.MAX_SAFE_INTEGER + 1 },
      }),
    ],
  ]) {
    const actual = await send(body, options);
    assert.equal(actual.status, status);
    assert.deepEqual(actual.body, { error });
    if (status === 405)
      assert.equal(actual.headers.allow, options.path ? "GET" : "POST");
  }
  assert.equal(calls, 0);
});

test("request parsing preserves literal integers and rejects ambiguous fields before admission", async (t) => {
  let calls = 0;
  const { send } = await listen(t, {
    run(job) {
      calls++;
      return evaluate(job);
    },
  });
  for (const body of [
    payload.replace('"initial":0', '"initial":1,"initial":0'),
    payload.replace('"initial":0', String.raw`"initial":1,"\u0069nitial":0`),
    payload.replace('"value":1', '"value":1.0000000000000001'),
    payload.replace('"start":0', '"start":1e-500'),
    payload.replace('"end":5', '"end":5.0'),
    payload.replace('"start":0', '"start":0E+2'),
    payload.replace('"id":"A"', String.raw`"id":"Q","i\u0064":"A"`),
    payload.replace('"order":', '"order":[],"order":'),
  ]) {
    const response = await send(body);
    assert.equal(response.status, 422);
    assert.equal(response.body.error, "invalid_input");
  }
  assert.equal(
    (
      await send(payload, {
        headers: { "Content-Type": ["application/json", "text/plain"] },
      })
    ).status,
    415,
  );
  assert.equal(calls, 0);
  const valid = await send(
    payload.replace('"initial"', String.raw`"\u0069nitial"`),
  );
  assert.equal(valid.status, 200);
  assert.equal(valid.body.analysis.cost, 1);
  assert.equal(calls, 1);
});

test("byte limit applies to both Content-Length and chunked requests, inclusively", async (t) => {
  const { send, health } = await listen(t);
  const full = payload.padEnd(maxBytes);
  assert.equal((await send(full)).status, 200);
  for (const data of [full + " ", [full.slice(0, 80), full.slice(80), " "]]) {
    const r = await send(data);
    assert.equal(r.status, 413);
    assert.equal(r.body.error, "body_too_large");
  }
  assert.equal((await health()).status, 200);
});

test("a full scheduler rejects excess work while health and accepted work survive shutdown", async (t) => {
  const entered = Promise.withResolvers(),
    release = Promise.withResolvers();
  const { api, send, health } = await listen(t, {
    capacity: 1,
    run: async (job) => {
      entered.resolve();
      await release.promise;
      return evaluate(job);
    },
  });
  const first = send();
  let stopped;
  try {
    await Promise.race([
      entered.promise,
      first.then(() => assert.fail("Job was never admitted")),
    ]);
    const busy = await send();
    assert.equal(busy.status, 503);
    assert.equal(busy.headers["retry-after"], "1");
    assert.equal((await health()).status, 200);
    stopped = api.drain();
    assert.equal(api.listening, false);
  } finally {
    release.resolve();
  }
  assert.equal((await first).status, 200);
  await stopped;
});

test("failed workers release their slot and error details stay local", async (t) => {
  let n = 0;
  const { send } = await listen(t, {
    capacity: 1,
    run: (job) => {
      if (++n === 1) throw new Error("internal details");
      if (n === 2) throw new DOMException("internal details", "AbortError");
      return evaluate(job);
    },
  });
  for (const [status, error] of [
    [500, "check_failed"],
    [504, "check_timeout"],
  ]) {
    const actual = await send();
    assert.equal(actual.status, status);
    assert.deepEqual(actual.body, { error });
  }
  assert.equal((await send()).status, 200);
  for (const capacity of [0, 1.5, 9, Infinity])
    assert.throws(() => createApi({ capacity }), RangeError);
});

test("CLI checks raw files, signals invalid input separately and handles bad ports", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "parallax-"));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const file = join(dir, "trace.json");
  const run = (...args) =>
    spawnSync(process.execPath, ["cli.mjs", ...args], {
      cwd: join(import.meta.dirname, ".."),
      encoding: "utf8",
      timeout: 10000,
    });
  await writeFile(file, JSON.stringify(trace));
  const result = run(file, "B", "W", "A");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), evaluate(JSON.parse(payload)));
  assert.equal(run("--help").status, 0);
  for (const args of [
    [],
    [dir],
    [file, "bad input"],
    [join(dir, "missing.json")],
  ]) {
    const failed = run(...args);
    assert.equal(failed.status, 2);
    assert.equal(failed.stdout, "");
  }
  for (const invalid of [
    " ".repeat(maxBytes + 1),
    JSON.stringify(trace).replace('"initial":0', '"initial":1,"initial":0'),
    JSON.stringify(trace).replace('"value":1', '"value":1.0000000000000001'),
  ]) {
    await writeFile(file, invalid);
    assert.equal(run(file).status, 2);
  }
  const badPort = spawnSync(process.execPath, ["api.mjs"], {
    cwd: join(import.meta.dirname, ".."),
    env: { ...process.env, PORT: "8787oops" },
    encoding: "utf8",
    timeout: 5000,
  });
  assert.equal(badPort.status, 2);
  assert.match(badPort.stderr, /PORT must/);
});
