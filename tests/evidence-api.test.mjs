import test from "node:test";
import assert from "node:assert/strict";
import { evidenceApi } from "../server/evidence.ts";
import { runEvidence } from "../src/evidence/model.ts";
import { evaluateEvidence } from "../src/evidence/evaluation.ts";

const base = "https://portfolio.example/api/v1/evidence/";
const sample = {
  query: "Were the two extra units delivered?",
  mode: "hybrid",
  stage: "after",
};
function submit(body, init = {}) {
  return evidenceApi(
    new Request(base + "retrieve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      ...init,
    }),
  );
}
test("REST response uses the same retrieval result as the local engine", async () => {
  const request = { ...sample, query: "  " + sample.query + "  " };
  const res = await submit(JSON.stringify(request));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), runEvidence(sample));
});
test("UTF-8 queries survive network chunks that split a multibyte character", async () => {
  const payload = { ...sample, query: "Защо фактурата е с 49 € по-висока?" };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const splitAt = bytes.indexOf(0xe2) + 1;
  assert.ok(splitAt > 1);
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, splitAt));
      controller.enqueue(bytes.subarray(splitAt));
      controller.close();
    },
  });
  const response = await submit(body, { duplex: "half" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), runEvidence(payload));
});
test("request-specific omissions never modify the next result", async () => {
  const requests = [
    { ...sample, omit: "GR-118" },
    sample,
    { ...sample, stage: "before" },
  ];
  const responses = await Promise.all(
    requests.map((body) => submit(JSON.stringify(body)).then((r) => r.json())),
  );
  assert.deepEqual(
    responses.map((r) => r.status),
    ["insufficient", "supported", "insufficient"],
  );
  assert.ok(responses[1].citations.includes("GR-118"));
  assert.ok(!responses[0].ranked.some((doc) => doc.id === "GR-118"));
});
test("retrieval validates encoding, envelope size, MIME type and methods", async () => {
  assert.equal((await submit("{")).status, 400);
  const bytes = Uint8Array.of(0x22, 0xc0, 0x80, 0x22);
  assert.equal((await submit(bytes)).status, 400);
  assert.equal(
    (await submit("...", { headers: { "content-type": "text/plain" } })).status,
    415,
  );
  assert.equal(
    (
      await submit("{}", {
        headers: {
          "content-type": "application/json",
          "content-length": "5000",
        },
      })
    ).status,
    413,
  );
  const split = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(3000));
      controller.enqueue(new Uint8Array(1200));
      controller.close();
    },
  });
  assert.equal((await submit(split, { duplex: "half" })).status, 413);
  const head = await evidenceApi(
    new Request(base + "retrieve", { method: "HEAD" }),
  );
  assert.equal(head.status, 405);
  assert.equal(head.headers.get("allow"), "POST");
  assert.equal(await head.text(), "");
  const unknown = await evidenceApi(new Request(base + "missing"));
  assert.equal(unknown.status, 404);
});
test("request schema rejects extra fields, unknown enums, invalid source IDs and bad query lengths", async () => {
  for (const body of [
    null,
    [],
    {},
    { ...sample, extra: true },
    { ...sample, query: " " },
    { ...sample, query: 0 },
    { ...sample, query: "a".repeat(301) },
    { ...sample, mode: "llm" },
    { ...sample, stage: "today" },
    { ...sample, omit: null },
    { ...sample, omit: "UNKNOWN" },
  ]) {
    const res = await submit(JSON.stringify(body));
    assert.equal(res.status, 422, JSON.stringify(body));
    assert.equal(typeof (await res.json()).error, "string");
  }
  assert.equal(
    (
      await submit(
        '{"__proto__":{},"query":"hello","mode":"hybrid","stage":"after"}',
      )
    ).status,
    422,
  );
});
test("evaluation API returns reproducible results, truthful methods and an empty HEAD", async () => {
  const request = (method) =>
    evidenceApi(new Request(base + "evaluation", { method }));
  const good = await request("GET");
  assert.equal(good.status, 200);
  assert.deepEqual(await good.json(), evaluateEvidence());
  const head = await request("HEAD");
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  const bad = await request("POST");
  assert.equal(bad.status, 405);
  assert.equal(bad.headers.get("allow"), "GET, HEAD");
});
