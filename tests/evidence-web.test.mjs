import assert from "node:assert/strict";
import { test } from "node:test";
import { paperTrail } from "../server/paper-trail.mjs";
import { analyzeDecision } from "../src/evidence/decision.ts";

const origin = "http://paper-trail.test";
const request = (path, method = "GET") =>
  paperTrail(new Request(new URL(path, origin), { method }));

test("each shareable finding renders the same analysis as its public API", async () => {
  for (let mask = 0; mask <= 15; mask++) {
    const page = await request("/?evidence=" + mask);
    assert.equal(page.status, 200);
    const markup = await page.text();
    const initial = markup.match(
      /<script type="application\/json" id="decision-initial">(.+?)<\/script>/s,
    );
    assert.ok(
      initial,
      "The page must render its evidence before JavaScript runs.",
    );
    const api = await request("/api/v1/evidence/decision?mask=" + mask);
    assert.deepEqual(JSON.parse(initial[1]), await api.json());
    assert.match(
      markup,
      new RegExp(
        'id="decision-verdict" data-state="' +
          analyzeDecision(mask).verdict +
          '"',
      ),
    );
    assert.equal((markup.match(/class="decision-file"/g) ?? []).length, 4);
    assert.equal((markup.match(/aria-pressed=/g) ?? []).length, 16);
  }
  assert.match(
    await (await request("/")).text(),
    /<h2 id="decision-title">Anatomy of a decision/,
  );
  const german = await (await request("/de/?evidence=15")).text();
  assert.match(german, /<html lang="de">/);
  assert.match(german, /Anatomie einer Entscheidung/);
  assert.match(german, /href="\/\?evidence=15"/);
});

test("styles, source inspector and every client module resolve with the correct media type", async () => {
  const page = await (await request("/")).text();
  for (const [, path] of page.matchAll(
    /<link rel="stylesheet" href="([^"]+)"/g,
  )) {
    const sheet = await request(path);
    assert.match(sheet.headers.get("content-type"), /text\/css/);
    assert.ok((await sheet.text()).includes("{"));
  }
  const source = await request(page.match(/<a href="(\/source\/[^"]+)"/)[1]);
  assert.match(source.headers.get("content-type"), /text\/plain/);
  assert.match(await source.text(), /export function analyzeDecision/);
  const pending = new Set([
    new URL(page.match(/<script type="module" src="([^"]+)"/)[1], origin).href,
  ]);
  for (const url of pending) {
    const response = await request(url);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/javascript/);
    const code = await response.text();
    assert.doesNotMatch(code, /import type |querySelectorAll<T>/);
    for (const [, specifier] of code.matchAll(/from\s+["']([^"']+)["']/g))
      pending.add(new URL(specifier, url).href);
  }
  assert.equal(pending.size, 4);
});

test("the web surface handles invalid replays, unknown paths and HEAD requests", async () => {
  for (const input of ["", "22", "-1", "3&evidence=2"])
    assert.equal((await request("/?evidence=" + input)).status, 400);
  const head = await request("/?evidence=15", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal((await request("/package.json")).status, 404);
  assert.equal((await request("/source/decision.ts", "POST")).status, 405);
});

test("the initial finding declares the locale of each formatted value", async () => {
  for (const [prefix, locale] of [
    ["/", "en-GB"],
    ["/de/", "de-DE"],
  ]) {
    const page = await (await request(prefix + "?evidence=7")).text();
    const formatted = [
      ...page.matchAll(
        /<(?:span|p|time)\b[^>]*(?:data-minor=|class="decision-amount"|data-day=)[^>]*>/g,
      ),
    ];
    assert.equal(formatted.length, 5);
    for (const [tag] of formatted) {
      assert.ok(
        tag.includes('translate="no"') && tag.includes(`lang="${locale}"`),
        tag,
      );
    }
  }
});
