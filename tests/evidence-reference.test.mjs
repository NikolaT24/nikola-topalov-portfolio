import test from "node:test";
import assert from "node:assert/strict";
import { paperTrail } from "../server/paper-trail.mjs";
import {
  checkReferences,
  originalInvoice,
  referenceCases,
  resultKeys,
} from "../src/reference-check.ts";

test("the three German exceptions distinguish missing fields from blank elements", () => {
  assert.equal(referenceCases.length, 24);
  assert.equal(
    new Set(
      referenceCases.map((row) =>
        JSON.stringify([row.buyer, row.seller, row.reference, row.order]),
      ),
    ).size,
    24,
  );
  assert.deepEqual(
    referenceCases
      .filter((row) => row.base && !row.passes)
      .map((row) => [row.seller, row.buyer, row.reference, row.order]),
    [
      ["DE", "DE", "missing", true],
      ["DE", "DE", "blank", false],
      ["DE", "DE", "blank", true],
    ],
  );
  assert.equal(
    referenceCases.filter((row) => row.domestic === null).length,
    18,
  );
  assert.equal(referenceCases.filter((row) => row.passes).length, 17);
});

test("changing one country drops only the domestic rule", () => {
  const abroad = checkReferences({ ...originalInvoice, seller: "AT" });
  assert.equal(originalInvoice.passes, false);
  assert.equal(abroad.base, originalInvoice.base);
  assert.equal(abroad.domestic, null);
  assert.equal(abroad.passes, true);
  assert.equal(resultKeys(abroad).local, "outside");
  const blank = checkReferences({
    ...originalInvoice,
    order: false,
    reference: "blank",
  });
  assert.equal(resultKeys(blank).baseReason, "emptyElement");
  assert.equal(resultKeys(blank).localReason, "blank");
});

test("the downloaded viewer supplies localized results and the exact source for the XML replay", async () => {
  for (const [path, title] of [
    ["/", "When is an order number enough?"],
    ["/de/", "Wann reicht die Bestellnummer aus?"],
  ]) {
    const markup = await (
      await paperTrail(new Request("http://localhost" + path))
    ).text();
    assert.ok(markup.includes(title));
    assert.match(markup, /id="reference-check"/);
    for (const row of referenceCases) {
      for (const [key, value] of Object.entries(resultKeys(row))) {
        assert.ok(
          markup.includes(
            'data-ref-text="' + key + '" data-ref-value="' + value + '"',
          ),
        );
      }
    }
  }
  for (const [path, pattern] of [
    ["/reference.css", /\.ref-result/],
    ["/client/entries/reference.ts", /loadInvoice/],
    ["/client/reference-check.ts", /checkReferences/],
    ["/downloads/reference_check.py?view=inline", /def invoice_xml/],
  ]) {
    const response = await paperTrail(new Request("http://localhost" + path));
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), pattern);
  }
});
