import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { connect } from "node:net";
import { createSocket } from "node:dgram";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { dashboard } from "./dashboard.mjs";
import { datagrams, sendMetrics } from "./dogstatsd.mjs";
import { localDriver } from "./drivers.mjs";
import { readers, summarize, trial } from "./experiment.mjs";
import { authenticate, createIssuer, listen, post } from "./issuer.mjs";

test("the HTTP issuer enforces overlap and one-way retirement without echoing input", async (t) => {
  const issuer = await createIssuer();
  t.after(() => issuer.close());
  const old = issuer.current();
  const login = (value) => post(issuer.port, "/login", value);
  assert.throws(() => issuer.retire());
  for (const invalid of [undefined, "unknown", "Bearer old"]) {
    assert.deepEqual(await login(invalid), { status: 401, body: "" });
  }
  assert.deepEqual(await login(old), { status: 204, body: "" });
  const next = issuer.rotate();
  assert.ok(old !== next);
  assert.throws(() => issuer.rotate());
  assert.equal((await login(old)).status, 204);
  assert.equal((await login(next)).status, 204);
  issuer.retire();
  assert.throws(() => issuer.retire());
  assert.deepEqual(await login(old), { status: 401, body: "" });
  assert.equal((await login(next)).status, 204);
  assert.equal((await post(issuer.port, "/retire", next)).status, 404);
  assert.ok(!JSON.stringify(issuer).includes(old));
});

test("unexpected responses and broken connections cannot count as 401s", async (t) => {
  const server = createServer((req, res) => {
    if (req.headers.authorization) return req.socket.destroy();
    res.writeHead(503).end();
  });
  const port = await listen(server);
  t.after(() => server.close());
  assert.equal(await authenticate(port), "error");
  assert.equal(await authenticate(port, "unused"), "error");
});

test("recovery starts at the first rejection, skips errors and can remain unobserved", () => {
  const samples = [
    [0, 204, 401, 401, 204],
    [5, "error", 401, 401, 204],
    [8, 204, "error", "error", 204],
    [12, 204, 204, 401, 204],
    [17, 204, 204, 401, 204],
  ].map(([atMs, volume, loaded, environment, subPath]) => ({
    atMs,
    status: { volume, loaded, environment, subPath },
  }));
  assert.deepEqual(summarize(samples), {
    volume: { attempts: 5, failures: 0, errors: 1, recoveryMs: null },
    loaded: { attempts: 5, failures: 2, errors: 1, recoveryMs: 12 },
    environment: { attempts: 5, failures: 4, errors: 1, recoveryMs: null },
    subPath: { attempts: 5, failures: 0, errors: 0, recoveryMs: null },
  });
});

test(
  "real worker, SIGHUP and replacement distinguish both retirement schedules",
  {
    timeout: 20000,
  },
  async () => {
    const early = await trial(localDriver(), "local", "early");
    const deferred = await trial(localDriver(), "local", "deferred");
    assert.deepEqual(early.totals, { attempts: 24, failures: 5, errors: 0 });
    assert.deepEqual(deferred.totals, { attempts: 24, failures: 0, errors: 0 });
    const ok = [204, 204, 204, 204];
    for (const r of [early, deferred]) {
      assert.equal(r.passed, true);
      assert.deepEqual(
        r.samples.map((s) => readers.map((key) => s.status[key])),
        r === early
          ? [ok, ok, [204, 401, 401, 401], [204, 204, 401, 401], ok, ok]
          : Array(6).fill(ok),
      );
      assert.deepEqual(
        r.samples.map((s) => s.state),
        early.samples.map((s) => s.state),
      );
      assert.deepEqual(
        Object.values(r.metrics).map((m) => m.failures),
        r === early ? [0, 1, 2, 2] : [0, 0, 0, 0],
      );
      const cut = r === early ? 2 : 5;
      assert.ok(
        r.samples[cut - 1].atMs <= r.retiredAtMs &&
          r.retiredAtMs <= r.samples[cut].atMs,
      );
      assert.equal(r.samples[cut].phase, "retired");
    }
    const [, , cutover, reload, replaced] = early.samples;
    assert.equal(early.metrics.loaded.recoveryMs, reload.atMs - cutover.atMs);
    for (const key of ["environment", "subPath"]) {
      assert.equal(early.metrics[key].recoveryMs, replaced.atMs - cutover.atMs);
      assert.ok(
        early.metrics[key].recoveryMs > early.metrics.loaded.recoveryMs,
      );
    }
    assert.ok(
      Object.values(deferred.metrics).every((m) => m.recoveryMs === null),
    );
    assert.doesNotMatch(dashboard([deferred]), /ms scale|NaN|Infinity/);
    const html = dashboard([early, deferred]);
    assert.equal(html.match(/class="s401"/g).length, 5);
    assert.equal(html.match(/class="s204"/g).length, 43);
    assert.ok(html.includes(early.metrics.loaded.recoveryMs + " ms"));
    assert.doesNotMatch(html, /<script|https?:|url\(/i);
    const output = html + JSON.stringify([early, deferred]);
    assert.ok(
      !/Bearer|authorization|demo-copper|demo-iris|[\w-]{43}/i.test(output),
    );
  },
);

test("invalid states abort and clean up, while unexpected status fails the trial", async () => {
  let closed = false;
  const driver = localDriver();
  await assert.rejects(
    trial(
      {
        ...driver,
        command: async () => ({
          phase: "initial",
          state: { volume: "private-fixture" },
        }),
        async close() {
          await driver.close();
          closed = true;
        },
      },
      "local",
      "early",
    ),
    { message: "Invalid observation" },
  );
  assert.equal(closed, true);

  const other = localDriver();
  const report = await trial(
    {
      ...other,
      async command(action) {
        const result = await other.command(action);
        result.extra = "private-fixture";
        if (result.status) result.status.volume = "error";
        return result;
      },
    },
    "local",
    "early",
  );
  assert.equal(report.passed, false);
  assert.equal(report.metrics.volume.errors, 6);
  assert.equal(report.metrics.volume.failures, 0);
  assert.doesNotMatch(
    JSON.stringify(report) + dashboard([report]) + datagrams(report),
    /private-fixture/,
  );
});

test(
  "DogStatsD sends only fixed counters and observed recoveries over loopback",
  {
    timeout: 5000,
  },
  async (t) => {
    const report = {
      mode: "local",
      policy: "early",
      metrics: summarize([
        {
          atMs: 1,
          status: { volume: 204, loaded: 401, environment: 401, subPath: 401 },
        },
        {
          atMs: 9,
          status: {
            volume: 204,
            loaded: 204,
            environment: 401,
            subPath: "error",
          },
        },
      ]),
    };
    const expected = datagrams(report);
    assert.equal(expected.length, 13);
    assert.ok(
      expected.includes(
        "keyframe.auth.recovery_ms:8|g|#mode:local,policy:early,reader:loaded",
      ),
    );
    assert.ok(
      expected.includes(
        "keyframe.auth.failures:2|c|#mode:local,policy:early,reader:environment",
      ),
    );
    assert.ok(
      expected.includes(
        "keyframe.auth.errors:1|c|#mode:local,policy:early,reader:subpath",
      ),
    );
    const receiver = createSocket("udp4");
    t.after(() => receiver.close());
    receiver.bind(0, "127.0.0.1");
    await once(receiver, "listening");
    const received = [];
    const done = new Promise((resolve) =>
      receiver.on("message", (packet) => {
        received.push(packet.toString());
        if (received.length === expected.length) resolve();
      }),
    );
    await sendMetrics([report], receiver.address().port);
    await done;
    assert.deepEqual(received.sort(), expected.sort());
  },
);

test("bound responses in bytes, even if the entire body arrives at once", async (t) => {
  const server = createServer((req, res) => {
    res.writeHead(401);
    res.end("é".repeat(req.url === "/small" ? 2048 : 2049));
  });
  const port = await listen(server);
  t.after(() => server.close());
  assert.equal((await post(port, "/small")).body.length, 2048);
  await assert.rejects(post(port, "/large"));
  assert.equal(await authenticate(port), "error");
});

test(
  "issuer shutdown closes incomplete requests",
  { timeout: 3000 },
  async (t) => {
    const issuer = await createIssuer();
    const socket = connect(issuer.port, "127.0.0.1");
    t.after(() => socket.destroy());
    await once(socket, "connect");
    socket.write("POST /login HTTP/1.1\r\n");
    // Depending on TCP timing the server can send FIN or RST.
    socket.on("error", (error) => assert.equal(error.code, "ECONNRESET"));
    const closed = new Promise((resolve) => socket.once("close", resolve));
    issuer.close();
    await closed;
  },
);

test("invalid arguments fail before cluster setup or export", () => {
  for (const args of [
    ["--auth early"],
    ["--auth", "early --dogstatsd"],
    ["--auth", ""],
    ["--auth", "late"],
    ["--auth", "--dogstatsd", "early"],
  ]) {
    const run = spawnSync("bash", ["run.sh", ...args], {
      cwd: import.meta.dirname,
      encoding: "utf8",
      env: { PATH: "/usr/bin:/bin" },
    });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /Usage/);
  }
  const run = spawnSync(process.execPath, ["auth.mjs", "early", "deferred"], {
    cwd: import.meta.dirname,
    encoding: "utf8",
  });
  assert.equal(run.status, 2);
  assert.equal(run.stdout, "");
});
