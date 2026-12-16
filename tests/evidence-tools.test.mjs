import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buildIndex } from "../scripts/paper-trail/index.mjs";
import { investigate } from "../scripts/paper-trail/llm.mjs";
import {
  evidencePresets,
  evidenceSources,
  runEvidence,
} from "../src/evidence/model.ts";

const request = {
  query: evidencePresets[0].query,
  stage: "after",
  mode: "hybrid",
};
const trace = runEvidence(request);
const quotes = trace.citations.map((id) => ({
  id,
  quote: evidenceSources.find((source) => source.id === id).text,
}));
const search = {
  id: "call_1",
  type: "function",
  function: { name: "search_evidence", arguments: "{}" },
};
const call = { tool_calls: [search] };
const verified = {
  content: JSON.stringify({ decision: "supported", evidence: quotes }),
};

// Each reply is scripted. The actual CLI, SQLite lookup, HTTP requests and
// citation checks run without credentials or a model installation.
async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "paper-trail-tools-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const db = join(dir, "case.sqlite");
  buildIndex(db);
  const calls = [],
    replies = [];
  const server = createServer(async (req, res) => {
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) body += chunk;
    calls.push(JSON.parse(body));
    const message = replies.shift();
    res.writeHead(message ? 200 : 503, {
      "content-type": "application/json",
      connection: "close",
    });
    res.end(JSON.stringify({ choices: [{ message }] }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const endpoint =
    "http://127.0.0.1:" + server.address().port + "/v1/chat/completions";
  const config = { endpoint, model: "scripted" };
  return {
    db,
    calls,
    replies,
    config,
    run: (scope = request) => investigate(db, scope, config),
  };
}

test("the CLI searches one SQLite snapshot, then verifies the model's quotes", async (t) => {
  const { db, calls, replies, config } = await fixture(t);
  replies.push({ ...call, content: "Unexpected model commentary" }, verified);
  const cli = fileURLToPath(
    new URL("../scripts/paper-trail/cli.mjs", import.meta.url),
  );
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [cli, "investigate", request.query, "--db", db, "--omit", "GR-117"],
    {
      env: {
        PAPER_TRAIL_LLM_URL: config.endpoint,
        PAPER_TRAIL_MODEL: config.model,
        PAPER_TRAIL_API_KEY: "fixture-token",
      },
    },
  );
  const expected = runEvidence({ ...request, omit: "GR-117" });
  assert.deepEqual(JSON.parse(stdout), {
    status: "supported",
    citations: quotes,
    answer: expected.answer,
    modelCalls: 2,
    steps: [
      {
        tool: "search_evidence",
        retrieved: expected.ranked.map((hit) => hit.id),
      },
      { outcome: "verified" },
    ],
  });
  assert.equal(calls.length, 2);
  const [first, second] = calls;
  assert.equal(first.tools.length, 1);
  assert.equal(first.tool_choice.function.name, "search_evidence");
  assert.equal(first.messages[1].content, request.query);
  assert.equal(second.tools, undefined);
  assert.deepEqual(second.messages.slice(2), [
    { role: "assistant", tool_calls: [search] },
    { role: "tool", tool_call_id: search.id, content: expected.prompt },
  ]);
  assert.ok(!JSON.stringify(calls).includes("GR-117"));
  assert.ok(!JSON.stringify(calls).includes("fixture-token"));
});

test("an early cutoff, a withheld receipt or an unproven payment stops after retrieval", async (t) => {
  const { calls, replies, run } = await fixture(t);
  for (const change of [
    { stage: "before" },
    { omit: "GR-118" },
    { query: evidencePresets[2].query },
  ]) {
    replies.push(call);
    const scope = { ...request, ...change };
    const result = run(scope);
    Object.assign(scope, request, { omit: undefined });
    const outcome = await result;
    assert.equal(outcome.status, "insufficient");
    assert.equal(outcome.modelCalls, 1);
    assert.deepEqual(outcome.steps[1], { outcome: "missing-evidence" });
    assert.deepEqual(outcome.citations, []);
  }
  assert.equal(calls.length, 3);
  assert.ok(calls.every((body) => body.messages.length === 2));
});

test("invalid inputs never reach the provider", async (t) => {
  const { calls, run } = await fixture(t);
  for (const change of [
    { stage: "late" },
    { omit: "invalid" },
    { query: " " },
    { mode: "keyword" },
  ])
    await assert.rejects(run({ ...request, ...change }));
  assert.equal(calls.length, 0);
});

test("a model cannot change the filters, submit SQL, choose another tool, or call twice", async (t) => {
  const { calls, replies, run } = await fixture(t);
  const invalid = [
    {},
    { tool_calls: [search, search] },
    { tool_calls: [{ ...search, id: "" }] },
    {
      tool_calls: [
        { ...search, function: { name: "release_payment", arguments: "{}" } },
      ],
    },
    ...['{"stage":"after"}', '{"sql":"SELECT 1"}', "[]", "{", null].map(
      (args) => ({
        tool_calls: [
          { ...search, function: { ...search.function, arguments: args } },
        ],
      }),
    ),
  ];
  for (const reply of invalid) {
    replies.push(reply);
    await assert.rejects(run(), /search_evidence/);
  }
  assert.equal(calls.length, invalid.length);
  replies.push(call, { ...call, ...verified });
  await assert.rejects(run(), /Unexpected tool call/);
  assert.equal(calls.length, invalid.length + 2);
});

test("abstention, a changed quantity and a failed completion yield no supported brief", async (t) => {
  const { calls, replies, run } = await fixture(t);
  replies.push(call, { content: '{"decision":"insufficient","evidence":[]}' });
  const abstained = await run();
  assert.equal(abstained.status, "insufficient");
  assert.deepEqual(abstained.steps[1], { outcome: "abstained" });
  assert.deepEqual(abstained.citations, []);
  replies.push(call, {
    content: verified.content.replace(
      "bills PO-1042 for 14",
      "bills PO-1042 for 12",
    ),
  });
  await assert.rejects(run(), /verbatim/);
  replies.push(call);
  await assert.rejects(run(), /HTTP 503/);
  assert.equal(calls.length, 6);
});
