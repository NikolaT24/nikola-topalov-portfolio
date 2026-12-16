import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { replayRetry } from "../src/retry.ts";
import {
  createOrderDatabase,
  readLedger,
  runSqliteCase,
  stageOrder,
} from "../scripts/lost-reply/sqlite.mjs";

const request = { key: "PO-7F2", quantity: 12 };
const empty = { orders: [], keyCount: 0, totalUnits: 0 };

function freshDatabase(t) {
  const directory = mkdtempSync(join(tmpdir(), "lost-reply-test-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const filename = join(directory, "orders.sqlite");
  createOrderDatabase(filename);
  return filename;
}

function ledger({ orders, keyCount, totalUnits }) {
  return { orders, keyCount, totalUnits };
}

function observation({ client, httpStatus, orderId }) {
  return { client, httpStatus, orderId };
}

for (const fault of ["before", "after"]) {
  for (const payload of ["same", "changed"]) {
    test(`SQLite matches the model across both policies: ${fault} commit, ${payload} payload`, () => {
      const actual = runSqliteCase({ fault, payload });
      const model = replayRetry({ fault, payload });
      const timedOut = model.find((frame) => frame.phase === "timeout");
      const result = model.find((frame) => frame.phase === "result");
      for (const policy of ["plain", "keyed"]) {
        assert.deepEqual(actual[policy].afterTimeout, ledger(timedOut[policy]));
        assert.deepEqual(actual[policy].first, observation(timedOut[policy]));
        assert.deepEqual(actual[policy].final, ledger(result[policy]));
        assert.deepEqual(actual[policy].retry, observation(result[policy]));
      }
    });
  }
}

test("overlapping writers contend for the lock, then replay the committed response", (t) => {
  const filename = freshDatabase(t);
  const writer = new DatabaseSync(filename);
  const contender = new DatabaseSync(filename);
  try {
    contender.exec("PRAGMA busy_timeout = 0");
    const original = stageOrder(writer, request);
    assert.deepEqual(readLedger(filename), empty);
    assert.throws(
      () => stageOrder(contender, request),
      (error) => error.errcode === 5,
    );
    writer.exec("COMMIT");

    const retried = stageOrder(contender, request);
    contender.exec("COMMIT");
    assert.equal(retried.client, "replayed");
    assert.equal(retried.httpStatus, original.httpStatus);
    assert.deepEqual(retried.body, original.body);
    assert.deepEqual(readLedger(filename), {
      orders: [{ id: "PO-1001", quantity: 12 }],
      keyCount: 1,
      totalUnits: 12,
    });
  } finally {
    writer.close();
    contender.close();
  }
});

test("a failed receipt insert rolls back its staged order", (t) => {
  const filename = freshDatabase(t);
  const db = new DatabaseSync(filename);
  try {
    db.exec(`
      CREATE TRIGGER interrupt_receipt BEFORE INSERT ON receipts
      BEGIN SELECT RAISE(ABORT, 'receipt interrupted'); END;
    `);
    assert.throws(() => stageOrder(db, request), /receipt interrupted/);
    assert.deepEqual(readLedger(filename), empty);
  } finally {
    db.close();
  }
});

for (const fault of ["before", "after"]) {
  test(`a fresh process can recover a writer exit ${fault} commit`, (t) => {
    const filename = freshDatabase(t);
    const moduleUrl = new URL(
      "../scripts/lost-reply/sqlite.mjs",
      import.meta.url,
    );
    const child = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        `
        import { DatabaseSync } from "node:sqlite";
        const [moduleUrl, filename, fault] = process.argv.slice(1);
        const { stageOrder } = await import(moduleUrl);
        const db = new DatabaseSync(filename);
        stageOrder(db, { key: "PO-7F2", quantity: 12 });
        if (fault === "after") db.exec("COMMIT");
        process.exit(73);
      `,
        moduleUrl.href,
        filename,
        fault,
      ],
      { encoding: "utf8" },
    );
    assert.ifError(child.error);
    assert.equal(child.status, 73, child.stderr);

    const db = new DatabaseSync(filename);
    try {
      const retry = stageOrder(db, { ...request, quantity: 18 });
      db.exec("COMMIT");
      assert.equal(retry.client, fault === "after" ? "conflict" : "created");
      const quantity = fault === "after" ? 12 : 18;
      assert.deepEqual(readLedger(filename), {
        orders: [{ id: "PO-1001", quantity }],
        keyCount: 1,
        totalUnits: quantity,
      });
    } finally {
      db.close();
    }
  });
}
