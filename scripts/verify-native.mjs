import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const directory = mkdtempSync(join(tmpdir(), "nikola-native-"));

function compile(name, flags = []) {
  const binary = join(directory, name);
  const source = fileURLToPath(
    new URL(`../public/downloads/${name}.cpp`, import.meta.url),
  );
  execFileSync(
    process.env.CXX || "c++",
    [
      "-std=c++20",
      "-O2",
      "-Wall",
      "-Wextra",
      "-pedantic",
      ...flags,
      source,
      "-o",
      binary,
    ],
    { stdio: "inherit" },
  );
  return binary;
}

function verify(binary, args, expected) {
  const output = execFileSync(binary, args, {
    encoding: "utf8",
    timeout: 60000,
  });
  const result = JSON.parse(output);
  assert.deepEqual(result, expected);
  console.log(JSON.stringify(result));
}

try {
  const race = compile("seat-race", ["-pthread"]);
  for (const clients of [2, 3, 4]) {
    const rounds = 100;
    verify(race, [String(clients), String(rounds)], {
      clients,
      rounds,
      splitMultiple: rounds,
      casInvalid: 0,
    });
  }
  verify(compile("structures-reference"), [], {
    listCases: 364,
    listsWithRepeatedValues: 348,
    treeInsertionOrders: 24,
    newInsertions: 96,
    duplicatesRejected: 96,
    expectedHits: 240,
    expectedMisses: 1200,
  });
} finally {
  rmSync(directory, { recursive: true, force: true });
}
