import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { verifiedQuotes } from "../src/citation-check.ts";
import {
  evidencePresets,
  evidenceSources,
  runEvidence,
} from "../src/evidence/model.ts";
import { makeEvidenceBrief } from "../scripts/paper-trail/llm.mjs";

const request = {
  query: evidencePresets[0].query,
  mode: "hybrid",
  stage: "after",
};

function evidenceFor(trace) {
  return trace.citations.map((id) => ({
    id,
    quote: evidenceSources.find((s) => s.id === id).text,
  }));
}

test("a required citation must be present in the retrieved snapshot", () => {
  const trace = runEvidence(request);
  const evidence = evidenceFor(trace);
  const proposal = { decision: "supported", evidence };
  const withheld = evidenceSources.filter((record) => record.id !== "GR-118");
  assert.throws(
    () => verifiedQuotes(proposal, trace.citations, withheld),
    /missing source/,
  );
  assert.throws(
    () => verifiedQuotes({ decision: "supported", evidence: [] }, [], []),
    /required evidence/,
  );
});

// An actual loopback HTTP exchange makes request shape and provider errors
// observable. These responses test the adapter, not model reasoning quality.
async function modelFixture(t) {
  const calls = [];
  const fixture = { status: 200, content: "", calls };
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    calls.push({
      method: req.method,
      path: req.url,
      auth: req.headers.authorization,
      body: JSON.parse(Buffer.concat(chunks).toString("utf8")),
    });
    res.writeHead(fixture.status, {
      "content-type": "application/json",
      connection: "close",
    });
    res.end(
      JSON.stringify({ choices: [{ message: { content: fixture.content } }] }),
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  fixture.config = {
    endpoint:
      "http://127.0.0.1:" + server.address().port + "/v1/chat/completions",
    model: "fixture-model",
  };
  return fixture;
}

test("a supported trace sends its retrieved passages and verifies the returned documentary evidence", async (t) => {
  const fixture = await modelFixture(t);
  const trace = runEvidence(request);
  assert.equal(trace.status, "supported");
  const evidence = evidenceFor(trace).reverse();
  fixture.content = JSON.stringify({ decision: "supported", evidence });
  const result = await makeEvidenceBrief(trace, {
    ...fixture.config,
    apiKey: "test-value",
  });
  assert.deepEqual(result, {
    status: "supported",
    answer: trace.answer,
    citations: evidence,
    modelCalled: true,
  });
  assert.equal(fixture.calls.length, 1);
  const call = fixture.calls[0];
  assert.equal(call.method, "POST");
  assert.equal(call.path, "/v1/chat/completions");
  assert.equal(call.auth, "Bearer test-value");
  assert.equal(call.body.model, fixture.config.model);
  assert.equal(call.body.temperature, 0);
  assert.equal(call.body.messages[0].role, "system");
  assert.deepEqual(call.body.messages[1], {
    role: "user",
    content: trace.prompt,
  });
  assert.ok(!call.body.messages[1].content.includes(trace.answer));
});

test("absent proof bypasses the endpoint, even with no configured model", async (t) => {
  const fixture = await modelFixture(t);
  for (const change of [
    { stage: "before" },
    { omit: "GR-118" },
    { query: evidencePresets[2].query },
  ]) {
    const trace = runEvidence({ ...request, ...change });
    assert.equal(trace.status, "insufficient");
    for (const config of [{}, fixture.config]) {
      const result = await makeEvidenceBrief(trace, config);
      assert.equal(result.modelCalled, false);
      assert.equal(result.status, "insufficient");
      assert.deepEqual(result.citations, []);
    }
  }
  assert.equal(fixture.calls.length, 0);
});

test("provider abstention is respected and malformed, mismatched and partial evidence is rejected", async (t) => {
  const fixture = await modelFixture(t);
  const trace = runEvidence(request);
  const evidence = evidenceFor(trace);
  assert.equal(evidence.length, 2);
  fixture.content = JSON.stringify({ decision: "insufficient", evidence: [] });
  assert.deepEqual(await makeEvidenceBrief(trace, fixture.config), {
    status: "insufficient",
    answer: "The model abstained.",
    citations: [],
    modelCalled: true,
  });
  const wrongOrder = evidenceSources.find((s) => s.id === "GR-117");
  for (const content of [
    "I think it was delivered.",
    JSON.stringify({
      decision: "supported",
      evidence,
      answer: "Payment cleared.",
    }),
    JSON.stringify({ decision: "supported", evidence: [evidence[0]] }),
    JSON.stringify({
      decision: "supported",
      evidence: [evidence[0], evidence[0]],
    }),
    JSON.stringify({
      decision: "supported",
      evidence: [evidence[0], { id: wrongOrder.id, quote: wrongOrder.text }],
    }),
    JSON.stringify({
      decision: "supported",
      evidence: [
        evidence[0],
        { ...evidence[1], quote: "The warehouse received 14." },
      ],
    }),
    JSON.stringify({
      decision: "supported",
      evidence: [
        evidence[0],
        { ...evidence[1], quote: evidence[1].quote.split(". ")[1] },
      ],
    }),
    JSON.stringify({ decision: "insufficient", evidence }),
  ]) {
    fixture.content = content;
    await assert.rejects(
      makeEvidenceBrief(trace, fixture.config),
      /model|evidence|citation/i,
    );
  }
  fixture.status = 503;
  await assert.rejects(makeEvidenceBrief(trace, fixture.config), /HTTP 503/);
});

test("the model path requires an explicitly configured HTTP endpoint and model", async () => {
  const trace = runEvidence(request);
  assert.equal(trace.status, "supported");
  await assert.rejects(makeEvidenceBrief(trace, {}), /PAPER_TRAIL/);
  await assert.rejects(
    makeEvidenceBrief(trace, {
      endpoint: "file:///tmp/provider",
      model: "local",
    }),
    /HTTP/,
  );
});
