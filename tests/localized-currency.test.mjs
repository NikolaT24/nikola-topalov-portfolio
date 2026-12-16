import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeTranslator } from "../src/language.ts";

const cases = JSON.parse(
  readFileSync(new URL("../i18n/cases.json", import.meta.url), "utf8"),
);
for (const [locale, column] of [
  ["bg", 1],
  ["de", 2],
]) {
  test(
    locale +
      " localizes monetary amounts in results while preserving the original request data",
    () => {
      const translate = makeTranslator(
        cases.map((row) => [row[0], row[column]]),
        locale,
      );
      const euro = new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "EUR",
      });
      assert.equal(
        translate("  +€1,234.50  "),
        "  +" + euro.format(1234.5) + "  ",
      );
      assert.equal(translate(euro.format(1234.5)), euro.format(1234.5));
      assert.ok(
        translate("€1,234.50 below order").startsWith(euro.format(1234.5)),
      );
      const fields = translate(
        "Unit price is €24.50 on the order and €19.75 on the invoice.",
      );
      assert.ok(
        fields.includes(euro.format(24.5)) &&
          fields.includes(euro.format(19.75)),
      );
      assert.equal(translate("PO-1042"), "PO-1042");
      const payload = '{"sku":"€12.00","unitCents":2450}';
      assert.equal(translate(payload), payload);
      assert.equal(translate("24.50"), "24.50");
    },
  );
}
test("English retains the original invoice amount", () => {
  assert.equal(makeTranslator([], "en")("€1,234.50"), "€1,234.50");
});
