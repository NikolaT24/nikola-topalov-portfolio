import { test } from "node:test";
import assert from "node:assert/strict";
import { evidenceApi } from "../server/evidence.ts";
import { analyzeDecision } from "../src/evidence/decision.ts";

const endpoint = "https://portfolio.test/api/v1/evidence/decision";
const call = (query = "", method = "GET") =>
  evidenceApi(new Request(endpoint + query, { method }));

test("the public replay endpoint returns all sixteen evidence configurations", async () => {
  for (let mask = 0; mask < 16; mask++) {
    const response = await call("?mask=" + mask);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /application\/json/);
    assert.deepEqual(await response.json(), analyzeDecision(mask));
  }
  assert.deepEqual(await (await call()).json(), analyzeDecision(7));
});

test("decision requests distinguish an empty file from an invalid mask", async () => {
  for (const suffix of ["", "16", "-1", "7.0", "7junk", "7&mask=8"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await call("?mask=" + suffix, method);
      assert.equal(response.status, 400);
      if (method === "HEAD") assert.equal(await response.text(), "");
    }
  }
  const head = await call("?mask=0", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  const write = await call("?mask=7", "POST");
  assert.equal(write.status, 405);
  assert.equal(write.headers.get("allow"), "GET, HEAD");
});
