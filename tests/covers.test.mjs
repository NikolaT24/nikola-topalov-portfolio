import { readFile } from "node:fs/promises";
import { printCaptions } from "../src/print-captions.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { projects } from "../src/catalog.ts";
import { initialBookedSeats } from "../src/domain.ts";
import { replayRetry } from "../src/retry.ts";
import { benchmarkHighlight } from "../scripts/eventy-benchmark.mjs";
import forecast from "../scripts/forecast-results.json" with { type: "json" };
import contracts from "../scripts/paper-trail/standalone/benchmark/results.json" with { type: "json" };
import { localizedPage } from "../scripts/localization.mjs";
import { linkedinPage } from "../scripts/linkedin.mjs";
import { opening, workIndex, works } from "../scripts/exhibition.mjs";
import { coverDescriptions, projectCover } from "../scripts/project-covers.mjs";

test("each case study has a self-contained, titled print", () => {
  assert.deepEqual(
    Object.keys(coverDescriptions).sort(),
    [
      "paper-trail",
      "parallax",
      "keyframe",
      ...projects.map(({ id }) => id),
    ].sort(),
  );
  for (const id of Object.keys(coverDescriptions)) {
    const svg = projectCover(id);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.includes(`<title id="${id}-title">`));
    assert.ok(
      svg.includes(
        `<desc id="${id}-description">${coverDescriptions[id]}</desc>`,
      ),
    );
    assert.doesNotMatch(svg, /NaN|Infinity|<image\b|<script\b/);
  }
  assert.throws(() => projectCover("missing-project"), RangeError);
});

test("the printed figures agree with the live project fixtures", () => {
  const paperTrail = projectCover("paper-trail");
  assert.ok(paperTrail.includes("INV-204") && paperTrail.includes("GR-118"));
  assert.equal((paperTrail.match(/data-received="true"/g) ?? []).length, 12);
  assert.equal((paperTrail.match(/data-received="false"/g) ?? []).length, 2);
  assert.ok(paperTrail.includes(">€49</text>"));
  const seating = projectCover("eventy");
  assert.equal((seating.match(/data-seat="/g) || []).length, 24);
  for (const id of initialBookedSeats)
    assert.ok(seating.includes(`data-seat="${id}" data-occupied="true"`));
  for (const key of ["original", "patched"])
    assert.ok(seating.includes(`${benchmarkHighlight[key]} ms</text>`));

  const procurement = projectCover("procurement-workbench");
  const frame = replayRetry().at(-1);
  for (const lane of [frame.plain, frame.keyed])
    assert.ok(procurement.includes(`>${lane.totalUnits}</text>`));
  assert.equal((procurement.match(/>PO-1001<\/text>/g) ?? []).length, 2);
  assert.equal((procurement.match(/>PO-1002<\/text>/g) ?? []).length, 1);

  const classification = projectCover("data-mining");
  for (const { hits, reviewed } of Object.values(forecast.test.metrics)) {
    assert.ok(classification.includes(`>${hits}</text>`));
    assert.ok(
      classification.includes(`>${reviewed} customers per list</text>`),
    );
    assert.ok(
      classification.includes(
        `width="${((644 * hits) / reviewed).toFixed(2)}"`,
      ),
    );
  }
  const geometry = projectCover("geometry-engine");
  assert.ok(geometry.includes(">(0,0)   (4,0)   (0,3)</text>"));
  assert.ok(geometry.includes(">(1,1)</text>"));
  assert.ok(geometry.includes(">48 / 48 JUnit</text>"));
});

test("both project summaries agree with the published experiments in each language", () => {
  const { model, frequency } = forecast.test.metrics;
  for (const lang of ["en", "de"]) {
    const hero = localizedPage(opening(), "/", lang);
    const cards = localizedPage(workIndex(), "/", lang);
    const outcome = (id) =>
      cards
        .split(`data-work-row="${id}"`)[1]
        .split('class="row-outcome">')[1]
        .split("</p>")[0];
    const number = new Intl.NumberFormat(lang).format;
    const url = lang === "de" ? "/de/work/" : "/work/";
    assert.ok(hero.includes(number(contracts.test)));
    for (const count of [
      contracts.test,
      contracts.descriptions,
      contracts.difference.gained,
      contracts.difference.lost,
    ]) {
      assert.ok(outcome("paper-trail").includes(number(count)));
    }
    for (const value of [
      forecast.test.customers,
      model.reviewed,
      model.roc_auc,
      frequency.hits - model.hits,
    ]) {
      assert.ok(outcome("data-mining").includes(number(value)));
    }
    for (const link of [
      "paper-trail/#contracts",
      "data-mining/#case-evidence",
    ]) {
      assert.ok(cards.includes(`href="${url}${link}"`));
    }
  }
});

test("the project card and LinkedIn entry both lead to the localized microphone demo", () => {
  for (const [locale, path, action] of [
    ["en", "/accentmirror/", "Try with your microphone"],
    ["de", "/de/accentmirror/", "Mit dem Mikrofon ausprobieren"],
  ]) {
    const gallery = localizedPage(workIndex(), "/", locale);
    const card = gallery
      .split('data-work-row="accentmirror"')[1]
      .split("</article>")[0];
    const description =
      locale === "de" ? "Sprachsignalverarbeitung" : "Speech processing";
    assert.ok(
      card.includes(`<h3><a href="${path}" aria-description="${description}">`),
    );
    assert.ok(card.includes(`href="${path}">${action}</a>`));
    assert.match(card, /src="\/media\/accentmirror\.jpg" loading="lazy"/);
    assert.ok(linkedinPage(locale).includes(`href="${path}"`));
  }
});

test("every selected project has an icon mask and a matching caption", async () => {
  const css = await readFile(
    new URL("../public/work-showcase.css", import.meta.url),
    "utf8",
  );
  for (const { id } of works) {
    const mask = css
      .split('[data-work-row="' + id + '"] {')[1]
      ?.split("}")[0]
      .match(/--stack-icon:\s*url\("(\/media\/(?:icons\/)?[a-z-]+\.svg)"\)/);
    assert.ok(mask, id + " needs an icon");
    const svg = await readFile(
      new URL("../public" + mask[1], import.meta.url),
      "utf8",
    );
    assert.match(svg, /<svg\b/);
    assert.ok(
      printCaptions[id]?.every((text) => text.trim().length > 0),
      id,
    );
  }
});
