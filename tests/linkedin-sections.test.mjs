import test from "node:test";
import assert from "node:assert/strict";
import { linkedinPage } from "../scripts/linkedin.mjs";
import { serveAsset } from "../server/static.ts";
import contracts from "../scripts/paper-trail/standalone/benchmark/results.json" with { type: "json" };
import forecast from "../scripts/forecast-results.json" with { type: "json" };

const domain = "https://portfolio.example";
const headers = { "user-agent": "LinkedInApp Android" };

for (const language of ["en", "de"]) {
  test(
    language +
      " presents the two real evaluations with localized figures and links",
    () => {
      const html = linkedinPage(language);
      const prefix = language === "en" ? "" : "/de";
      const percentage = new Intl.NumberFormat(language, {
        style: "percent",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      for (const { top1 } of [contracts.bm25, contracts.reranked]) {
        assert.ok(html.includes(`<dd>${percentage.format(top1)}</dd>`));
      }
      for (const value of [contracts.test, contracts.descriptions]) {
        assert.ok(html.includes(value.toLocaleString(language)));
      }
      const { model, frequency } = forecast.test.metrics;
      assert.ok(
        html.includes(
          model.roc_auc.toLocaleString(language, { maximumFractionDigits: 3 }),
        ),
      );
      assert.ok(
        html.includes(String(frequency.hits)) &&
          html.includes(String(model.hits)),
      );
      for (const link of [
        "paper-trail/#contracts",
        "parallax/#experiment",
        "keyframe/#experiment",
        "data-mining/#case-evidence",
        "procurement-workbench/#lost-reply",
      ]) {
        assert.ok(html.includes(`href="${prefix}/work/${link}"`));
      }
    },
  );

  test(
    language +
      " offers both résumé actions directly on the mobile landing page",
    () => {
      const markup = linkedinPage(language);
      const prefix = language === "en" ? "" : "/de";
      const file = language === "en" ? "Resume.pdf" : "Resume-de.pdf";
      assert.ok(
        markup.includes('class="resume" href="' + prefix + '/resume/"'),
      );
      assert.ok(
        markup.includes(
          'class="pdf" href="/downloads/Nikola-Topalov-' + file + '" download',
        ),
      );
      assert.doesNotMatch(
        markup,
        /my SAP internship|mein Praktikum bei SAP|über mein SAP-Praktikum/i,
      );
    },
  );
}

test("LinkedIn mobile section links have matching section targets and keep the selected language", () => {
  for (const language of ["en", "de"]) {
    const prefix = language === "en" ? "" : "/" + language;
    const compact = linkedinPage(language);
    for (const fragment of [
      "work",
      "contact",
      "overview",
      "main",
      "profile-languages",
    ])
      assert.ok(compact.includes('id="' + fragment + '"'));
    for (const fragment of [
      "profile",
      "map",
      "lab",
      "bench",
      "notebook",
      "print-construction",
    ]) {
      assert.ok(compact.includes('id="' + fragment + '"'));
      assert.ok(
        compact.includes('href="' + prefix + "/?view=full#" + fragment + '"'),
      );
    }
    assert.doesNotMatch(compact, /<script\b/i);
  }
});

test("sharing a particular technical-map route from LinkedIn opens the full map with its selection", async () => {
  for (const prefix of ["", "/de"]) {
    const home = prefix + "/";
    const files = {
      [home]: { text: "full", etag: '"home"', mime: "text/html" },
      [home + "linkedin/"]: {
        text: "compact",
        etag: '"entry"',
        mime: "text/html",
      },
    };
    const response = serveAsset(
      new Request(domain + home + "?route=ui&topic=swing&trk=share#map", {
        headers,
      }),
      files,
      files[home],
    );
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "full");
  }
});
