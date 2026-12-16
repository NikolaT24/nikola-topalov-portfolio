import { createHash } from "node:crypto";
import { closeSync, mkdtempSync, openSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const requestKey = "PO-7F2";
const faults = ["before", "after"];
const payloads = ["same", "changed"];

export function createOrderDatabase(filename) {
  // Reserve a new file without replacing an existing database.
  closeSync(openSync(filename, "wx", 0o600));
  const db = new DatabaseSync(filename);
  try {
    db.exec(`
      BEGIN;
      CREATE TABLE orders (
        sequence INTEGER PRIMARY KEY,
        quantity INTEGER NOT NULL CHECK (quantity > 0)
      ) STRICT;
      CREATE TABLE receipts (
        request_key TEXT PRIMARY KEY,
        fingerprint TEXT NOT NULL,
        order_sequence INTEGER NOT NULL UNIQUE REFERENCES orders(sequence),
        status INTEGER NOT NULL,
        body TEXT NOT NULL
      ) STRICT;
      COMMIT;
    `);
  } finally {
    db.close();
  }
}

function orderId(sequence) {
  return `PO-${1000 + Number(sequence)}`;
}

// Begin the transaction and stage its writes. The caller chooses COMMIT or
// ROLLBACK, allowing the experiment to stop at the actual commit boundary.
export function stageOrder(db, { quantity, key = null }) {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("Quantity must be a positive safe integer.");
  }
  if (key !== null && (typeof key !== "string" || key.trim().length === 0)) {
    throw new TypeError("The request key must be a nonempty string.");
  }
  db.exec("BEGIN IMMEDIATE");
  try {
    const fingerprint = createHash("sha256")
      .update(JSON.stringify({ quantity }))
      .digest("hex");
    if (key !== null) {
      const saved = db
        .prepare(
          "SELECT fingerprint, status, body FROM receipts WHERE request_key = ?",
        )
        .get(key);
      if (saved) {
        if (saved.fingerprint !== fingerprint) {
          return {
            client: "conflict",
            httpStatus: 409,
            body: { error: "key_payload_conflict" },
          };
        }
        return {
          client: "replayed",
          httpStatus: saved.status,
          body: JSON.parse(saved.body),
        };
      }
    }

    const write = db
      .prepare("INSERT INTO orders(quantity) VALUES (?)")
      .run(quantity);
    const body = { orderId: orderId(write.lastInsertRowid), quantity };
    if (key !== null) {
      db.prepare(
        `
        INSERT INTO receipts(request_key, fingerprint, order_sequence, status, body)
        VALUES (?, ?, ?, 201, ?)
      `,
      ).run(key, fingerprint, write.lastInsertRowid, JSON.stringify(body));
    }
    return { client: "created", httpStatus: 201, body };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function readLedger(filename) {
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    db.exec("BEGIN");
    const orders = db
      .prepare("SELECT sequence, quantity FROM orders ORDER BY sequence")
      .all()
      .map(({ sequence, quantity }) => ({ id: orderId(sequence), quantity }));
    const { keyCount } = db
      .prepare("SELECT COUNT(*) AS keyCount FROM receipts")
      .get();
    db.exec("COMMIT");
    return {
      orders,
      keyCount,
      totalUnits: orders.reduce((units, order) => units + order.quantity, 0),
    };
  } finally {
    db.close();
  }
}

function attempt(filename, request, fault) {
  const db = new DatabaseSync(filename);
  try {
    const response = stageOrder(db, request);
    db.exec(fault === "before" ? "ROLLBACK" : "COMMIT");
    if (fault) return { client: "timeout", httpStatus: null, orderId: null };
    return {
      client: response.client,
      httpStatus: response.httpStatus,
      orderId: response.body.orderId ?? null,
    };
  } finally {
    db.close();
  }
}

function runLane(filename, key, fault, payload) {
  createOrderDatabase(filename);
  const first = attempt(filename, { key, quantity: 12 }, fault);
  const afterTimeout = readLedger(filename);
  const retry = attempt(filename, {
    key,
    quantity: payload === "same" ? 12 : 18,
  });
  return { first, afterTimeout, retry, final: readLedger(filename) };
}

export function runSqliteCase({ fault = "after", payload = "same" } = {}) {
  if (!faults.includes(fault) || !payloads.includes(payload)) {
    throw new TypeError(
      "Expected fault before|after and payload same|changed.",
    );
  }
  const directory = mkdtempSync(join(tmpdir(), "lost-reply-"));
  try {
    return {
      fault,
      payload,
      plain: runLane(join(directory, "plain.sqlite"), null, fault, payload),
      keyed: runLane(
        join(directory, "keyed.sqlite"),
        requestKey,
        fault,
        payload,
      ),
    };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function runSqliteMatrix() {
  return faults.flatMap((fault) =>
    payloads.map((payload) => runSqliteCase({ fault, payload })),
  );
}
