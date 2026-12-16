import assert from "node:assert/strict";
import test from "node:test";
import { engineeringPages } from "../scripts/engineering.mjs";
import { filesPage } from "../scripts/file-index.mjs";
import { casePage } from "../scripts/cases.mjs";
import { languages, localizedPage, phrases } from "../scripts/localization.mjs";
import { projects } from "../src/catalog.ts";
import { localizedReading, makeTranslator } from "../src/language.ts";

const translations = languages.filter((language) => language !== "en");
const labs = new Map(engineeringPages());
const mining = casePage(projects.find((p) => p.id === "data-mining"));

for (const language of translations) {
  const render = (html, path) => localizedPage(html, path, language);
  test(`${language}: voice-control names contain the visible control labels`, () => {
    const files = render(filesPage(language), "/files/");
    const code = language.toUpperCase();
    assert.match(files, new RegExp(`<summary aria-label="${code} — [^"]+"`));
    const brand = "Topalov";
    assert.match(
      files,
      new RegExp(`class="brand"[^>]+aria-label="[^"]*${brand}[^"]*"`),
    );
    assert.ok(files.includes(`<span>${brand}.</span>`));

    for (const [section, expectedCount] of [
      ["concurrency", 2],
      ["structures", 4],
    ]) {
      const path = `/engineering/${section}/`;
      const html = render(labs.get(path), path);
      const controls = [
        ...html.matchAll(
          /<button[^>]+(?:id="race-(?:back|next)"|data-(?:prev|next)\b)[^>]*aria-label="([^"]+)"[^>]*>([^<]+)<\/button>/g,
        ),
      ];
      assert.equal(controls.length, expectedCount);
      for (const [, accessible, visible] of controls)
        assert.ok(accessible.includes(visible), `${visible} in ${accessible}`);
    }
  });

  test(`${language}: reported counts and scores retain their precision in the reading language`, () => {
    const total = new Intl.NumberFormat(language).format(23817);
    const path = "/engineering/precision/";
    assert.ok(
      render(labs.get(path), path).includes(
        `id="kernel-tested">${total}</strong>`,
      ),
    );
    assert.ok(
      render(mining, "/work/data-mining/").includes("<td>0,89178</td>"),
    );
    assert.equal(localizedReading("23,817", language), total);
    assert.equal(localizedReading("2.00 ms", language), "2,00 ms");
    assert.equal(localizedReading("-0.0170", language), "-0,0170");
    assert.equal(localizedReading("IEEE 754", language), "IEEE 754");
  });
}

test("terminal coordinates keep decimal commas distinct from the pair separator", () => {
  for (const language of translations) {
    const translate = makeTranslator(phrases(["shared"], language), language);
    const x = localizedReading("-2.5e-14", language);
    const y = localizedReading("1.25", language);
    const result = translate(`Intersection = (${x}, ${y})`);
    assert.ok(result.endsWith("(-2,5e-14; 1,25)"), result);
  }
  assert.equal(localizedReading("2.5e-14", "en"), "2.5e-14");
});
