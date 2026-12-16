import test from "node:test";
import assert from "node:assert/strict";
import { evidencePage } from "../scripts/evidence-page.mjs";
import {
  localizedPage,
  pageAreas,
  phrases,
  translateMarkup,
} from "../scripts/localization.mjs";
import { makeTranslator } from "../src/language.ts";
import { decisionSources } from "../src/evidence/decision.ts";
import { formats } from "../src/decision-copy.ts";
import { evidencePresets, runEvidence } from "../src/evidence/model.ts";

const path = "/work/paper-trail/";
function readPhrases(output, locale) {
  const values = new Set();
  const main = output.match(/<main\b[^>]*>[\s\S]*?<\/main>/)[0];
  translateMarkup(main, locale, (value) => {
    values.add(value.trim());
    return value;
  });
  return values;
}
const englishPhrases = readPhrases(evidencePage(), "en");
const sourceIds = new Set(decisionSources.map((source) => source.id));
const formatNames = Object.values(formats);
const questions = {
  de: {
    delivery: "Sind die beiden zusätzlichen Teile angekommen?",
    variance: "Woher kommt der Aufpreis von 49 Euro?",
    payment: "Wurde die Rechnung bezahlt?",
    unknown: "Wer hat den Versicherungsvertrag unterschrieben?",
  },
};

for (const locale of ["de"]) {
  const t = makeTranslator(phrases(pageAreas(path), locale), locale);

  test(
    locale + " localizes the case study while preserving its source material",
    () => {
      const output = localizedPage(evidencePage(locale), path, locale);
      // Inspect delivered markup, including phrases rendered directly for this locale.
      const uncovered = [...readPhrases(output, locale)].filter(
        (phrase) =>
          /[A-Za-z]/.test(phrase) &&
          englishPhrases.has(phrase) &&
          !/^(?:[\d:]+\s+)?UTC$/.test(phrase) &&
          !formatNames.includes(phrase) &&
          !phrase.split(" + ").every((id) => sourceIds.has(id)),
      );
      assert.deepEqual(uncovered, []);
      const query = evidencePresets[0][locale];
      assert.ok(
        output.includes("&quot;query&quot;: &quot;" + query + "&quot;"),
      );
      assert.match(output, /data-signal="score">0,\d{3}</);
      assert.ok(output.includes('<html lang="' + locale + '">'));
      assert.ok(output.includes(`/js/locale/${locale}/paper-trail.js`));
      assert.ok(output.includes(">" + query + "</p>"));
      assert.ok(output.includes('lang="en" translate="no"'));
      const record =
        "PO-1042: the warehouse accepted 12 units of OPT-30 in all.";
      assert.ok(output.includes(record));
    },
  );

  test(
    locale +
      " presets and independently worded queries produce localized findings",
    () => {
      const inputs = [
        ...evidencePresets.map((preset) => {
          assert.equal(t(preset.query), preset[locale]);
          return [preset.id, preset[locale]];
        }),
        ...Object.entries(questions[locale]),
      ];
      for (const [intent, query] of inputs) {
        const request = { query, mode: "hybrid", stage: "after" };
        const result = runEvidence(request);
        assert.equal(result.intent, intent, query);
        const citations =
          intent === "delivery"
            ? ["INV-204", "GR-118"]
            : intent === "variance"
              ? ["PO-1042", "INV-204"]
              : [];
        assert.deepEqual(result.citations, citations, query);
        assert.equal(
          result.status,
          citations.length ? "supported" : "insufficient",
          query,
        );
        assert.notEqual(t(result.answer), result.answer, result.answer);
        if (citations.length) {
          const withheld = runEvidence({ ...request, omit: citations[0] });
          assert.equal(withheld.status, "insufficient", query);
          assert.notEqual(t(withheld.answer), withheld.answer, withheld.answer);
        }
      }
    },
  );
}
