import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  evidenceCutoffs,
  evidenceQueryVector,
  evidencePresets,
  evidenceSources,
  evidenceVector,
  runEvidence,
} from "../src/evidence/model.ts";
import { buildIndex, searchIndex } from "../scripts/paper-trail/index.mjs";
import { retrieveFromIndex } from "../scripts/paper-trail/llm.mjs";

const defaultRequest = {
  query: evidencePresets[0].query,
  mode: "hybrid",
  stage: "after",
};

function databasePath(t) {
  const dir = mkdtempSync(join(tmpdir(), "paper-trail-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "case.sqlite");
}

test("a separately started process reads the persisted vector index", (t) => {
  const db = databasePath(t);
  const cli = fileURLToPath(
    new URL("../scripts/paper-trail/cli.mjs", import.meta.url),
  );
  function run(...args) {
    return JSON.parse(
      execFileSync(
        process.execPath,
        ["--disable-warning=ExperimentalWarning", cli, ...args, "--db", db],
        { encoding: "utf8" },
      ),
    );
  }
  const indexed = run("index");
  assert.equal(indexed.documents, evidenceSources.length);
  assert.ok(indexed.components > indexed.documents);
  const results = run("search", defaultRequest.query);
  assert.ok(results.length > 0);
  assert.ok(results.some((row) => row.id === "GR-118"));
  assert.deepEqual(run("index"), indexed);
  assert.deepEqual(run("search", defaultRequest.query), results);
});

test("sparse SQL matches an independent exhaustive cosine scan", (t) => {
  const db = databasePath(t);
  buildIndex(db);
  for (const stage of ["before", "after"]) {
    for (const query of [
      ...evidencePresets.map((p) => p.query),
      "warehouse",
      "order",
      "xyzzy",
    ]) {
      const q = evidenceQueryVector(query);
      const expected = new Map();
      for (const source of evidenceSources.filter(
        (s) => s.at <= evidenceCutoffs[stage] && s.id !== "GR-117",
      )) {
        const d = evidenceVector(source.title + " " + source.text);
        const dot = q.reduce(
          (sum, weight, dimension) => sum + weight * d[dimension],
          0,
        );
        const cosine = dot / (Math.hypot(...q) * Math.hypot(...d));
        if (cosine > 0) expected.set(source.id, cosine);
      }
      const rows = searchIndex(db, { query, stage, omit: "GR-117" });
      assert.deepEqual(
        new Set(rows.map((r) => r.id)),
        new Set(expected.keys()),
      );
      for (const [i, row] of rows.entries()) {
        assert.ok(Math.abs(row.score - expected.get(row.id)) < 1e-10);
        if (i) assert.ok(rows[i - 1].score >= row.score);
      }
    }
  }
});

test("the reopened index reproduces the public hybrid trace across presets, snapshots and omissions", (t) => {
  const db = databasePath(t);
  buildIndex(db);
  for (const preset of evidencePresets)
    for (const query of [preset.query, preset.de]) {
      for (const stage of ["before", "after"])
        for (const omit of [undefined, "GR-118", "INV-204"]) {
          const request = { ...defaultRequest, query, stage, omit };
          assert.deepEqual(
            retrieveFromIndex(db, request),
            runEvidence(request),
          );
        }
    }
});

test("stale vector weights require an explicit rebuild", (t) => {
  const db = databasePath(t);
  buildIndex(db);
  const connection = new DatabaseSync(db);
  try {
    connection.exec(
      "UPDATE paper_trail_meta SET value='older-model' WHERE name='model'",
    );
  } finally {
    connection.close();
  }
  assert.throws(() => searchIndex(db, defaultRequest), /index command again/);
  buildIndex(db);
  assert.ok(searchIndex(db, defaultRequest).length > 0);
});

test("the local query tool rejects invalid filters and questions", (t) => {
  const db = databasePath(t);
  buildIndex(db);
  for (const invalid of [
    { stage: "later" },
    { stage: "toString" },
    { omit: "missing" },
    { query: " " },
    { query: "x".repeat(301) },
  ]) {
    assert.throws(() => searchIndex(db, { ...defaultRequest, ...invalid }));
  }
});
