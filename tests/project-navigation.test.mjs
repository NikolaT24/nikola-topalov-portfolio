import assert from "node:assert/strict";
import test from "node:test";
import { accentMirrorPage } from "../scripts/accentmirror.mjs";
import { casePage } from "../scripts/cases.mjs";
import { parallaxPage } from "../scripts/parallax.mjs";
import { keyframePage } from "../scripts/keyframe.mjs";
import { evidencePage } from "../scripts/evidence-page.mjs";
import { workIndex } from "../scripts/exhibition.mjs";
import { localizedPage } from "../scripts/localization.mjs";
import { projects } from "../src/catalog.ts";

const cases = new Map(
  projects.map((project) => [project.id, () => casePage(project)]),
);
cases.set("paper-trail", evidencePage);
cases.set("accentmirror", accentMirrorPage);
cases.set("keyframe", keyframePage);
cases.set("parallax", parallaxPage);
const pathFor = (id) =>
  id === "accentmirror" ? "/accentmirror/" : "/work/" + id + "/";
const order = Array.from(
  workIndex().matchAll(/data-work-row="([^"]+)"/g),
  (match) => match[1],
);

for (const [lang, prefix, all, next] of [
  ["en", "", "All projects", "Next project"],
  ["de", "/de", "Alle Projekte", "Nächstes Projekt"],
]) {
  test(`${lang}: every case study leads to the next project in gallery order`, () => {
    assert.equal(order.length, cases.size);
    assert.deepEqual(new Set(order), new Set(cases.keys()));
    for (const [index, id] of order.entries()) {
      const path = pathFor(id);
      const page = localizedPage(cases.get(id)(lang), path, lang);
      const nav = page.match(
        /<nav class="next-work"[^>]*>([\s\S]*?)<\/nav>/,
      )?.[1];
      assert.ok(nav, path);
      const links = Array.from(
        nav.matchAll(/href="([^"]+)"/g),
        (match) => match[1],
      );
      const successor = order[(index + 1) % order.length];
      assert.deepEqual(links, [prefix + "/#work", prefix + pathFor(successor)]);
      assert.ok(nav.includes(all) && nav.includes(next), nav);
    }
  });
}
