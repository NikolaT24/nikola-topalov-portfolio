import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  describe,
  settings,
  incident,
  versions,
  orders,
} from "../src/scene.ts";
import { assets } from "../demo.mjs";
test("All scenarios agree with direct enumeration and the recorded cluster trace", async () => {
  const example = JSON.parse(
    await readFile(new URL("../examples/incident.json", import.meta.url)),
  );
  assert.deepEqual(describe(incident).trace, example);
  assert.equal(new Set(orders).size, 6);
  for (const de of [true, false])
    for (const mode of versions)
      for (let start = 0; start <= 3; start++) {
        const query = new URLSearchParams({ mode, start: String(start) });
        assert.deepEqual(settings(query), { mode, start });
        const data = describe(settings(query), de);
        const expected =
          mode === "unwritten"
            ? 0
            : mode === "primary"
              ? start < 2
                ? 2
                : 1
              : start < 2
                ? 1
                : 0;
        assert.equal(data.count, expected);
        assert.equal(data.analysis.legal, expected > 0);
        assert.equal(
          data.analysis.cost,
          mode === "unwritten" ? null : expected ? 0 : 1,
        );
      }
});
test("Duplicate, partial and malformed inputs never become a valid scenario", () => {
  for (const bad of [
    "mode=",
    "mode=unknown",
    "mode=local&mode=primary",
    "start=1&start=1",
    "start=-1",
    "start=00",
    "start=4",
    "start=1%0A",
    "start=1e0",
    "start=1.2",
    "start=",
  ])
    assert.equal(settings(new URLSearchParams(bad)), null, bad);
  assert.deepEqual(settings(new URLSearchParams("utm=1")), incident);
});
test("Standalone pages link to all their assets, including under a nested path", async () => {
  const files = await assets();
  for (const path of ["index.html", "de/index.html"]) {
    const html = files.get(path);
    assert.ok(
      html.includes(path.startsWith("de/") ? "Unmöglich" : "Impossible"),
    );
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (url.startsWith("https:")) continue;
      const dest = new URL(url, "https://demo.test/demo/" + path);
      if (dest.hash) assert.ok(ids.includes(dest.hash.slice(1)));
      const name = dest.pathname.replace(/^\/demo\//, "");
      assert.ok(
        files.has(name.endsWith("/") || !name ? name + "index.html" : name),
        dest.href,
      );
    }
  }
  for (const [name, body] of files)
    if (name.endsWith(".js"))
      for (const [, file] of body.matchAll(/from "\.\/([^"]+)"/g))
        assert.ok(files.has(file), file);
});
