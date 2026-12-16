import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  evidenceCutoffs,
  evidenceQueryVector,
  evidenceSources,
  evidenceVector,
} from "../../src/evidence/model.ts";

// The HTTP runtime uses an in-memory index; this offline store reuses its
// unit-length vectorizer. A model edit requires an explicit index rebuild.
const fingerprint = createHash("sha256")
  .update("paper-trail-sparse-vector-store-v1\n")
  .update(readFileSync(new URL("../../src/evidence/model.ts", import.meta.url)))
  .digest("hex");

export function buildIndex(filename) {
  const db = new DatabaseSync(filename);
  try {
    db.exec(`
      PRAGMA foreign_keys = ON;
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS paper_trail_meta (
        name TEXT PRIMARY KEY, value TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS paper_trail_document (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, recorded_at TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS paper_trail_component (
        dimension INTEGER NOT NULL,
        document TEXT NOT NULL REFERENCES paper_trail_document(id) ON DELETE CASCADE,
        weight REAL NOT NULL,
        PRIMARY KEY (dimension, document)
      ) WITHOUT ROWID;
      DELETE FROM paper_trail_document;
    `);
    const insertDocument = db.prepare(
      "INSERT INTO paper_trail_document(id, title, recorded_at) VALUES (?, ?, ?)",
    );
    const insertComponent = db.prepare(
      "INSERT INTO paper_trail_component(dimension, document, weight) VALUES (?, ?, ?)",
    );
    let components = 0;
    for (const source of evidenceSources) {
      insertDocument.run(source.id, source.title, source.at);
      const vector = evidenceVector(source.title + " " + source.text);
      vector.forEach((weight, dimension) => {
        if (weight !== 0) {
          insertComponent.run(dimension, source.id, weight);
          components++;
        }
      });
    }
    db.prepare(
      `INSERT INTO paper_trail_meta(name, value) VALUES ('model', ?)
                ON CONFLICT(name) DO UPDATE SET value = excluded.value`,
    ).run(fingerprint);
    db.exec("COMMIT");
    return { documents: evidenceSources.length, components };
  } finally {
    db.close(); // Closing an uncommitted transaction rolls it back.
  }
}

export function validateSearch(request) {
  if (!Object.hasOwn(evidenceCutoffs, request.stage))
    throw new Error("Stage must be before or after.");
  if (
    typeof request.query !== "string" ||
    !request.query.trim() ||
    request.query.length > 300
  )
    throw new Error("Use a question between 1 and 300 characters.");
  if (
    request.omit !== undefined &&
    !evidenceSources.some((source) => source.id === request.omit)
  )
    throw new Error("Unknown record to omit.");
}

export function searchIndex(filename, request) {
  validateSearch(request);
  const cutoff = evidenceCutoffs[request.stage];
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    const meta = db
      .prepare("SELECT value FROM paper_trail_meta WHERE name = 'model'")
      .get();
    if (meta?.value !== fingerprint)
      throw new Error(
        "Index belongs to another model revision. Run the index command again.",
      );
    // Both vectors have unit L2 norm (or are zero). Their dot product is
    // cosine similarity. SQLite's primary key finds the postings for each
    // nonzero query dimension; eligibility is applied before aggregation.
    return db
      .prepare(
        `
      WITH query(dimension, weight) AS (
        SELECT CAST(key AS INTEGER), CAST(value AS REAL)
        FROM json_each(?) WHERE value <> 0
      )
      SELECT d.id, d.title, MIN(1, SUM(c.weight * q.weight)) AS score
      FROM query AS q
      JOIN paper_trail_component AS c ON c.dimension = q.dimension
      JOIN paper_trail_document AS d ON d.id = c.document
      WHERE d.recorded_at <= ? AND d.id <> ?
      GROUP BY d.id
      HAVING score > 0
      ORDER BY score DESC, d.id ASC
    `,
      )
      .all(
        JSON.stringify(evidenceQueryVector(request.query)),
        cutoff,
        request.omit || "",
      );
  } finally {
    db.close();
  }
}
