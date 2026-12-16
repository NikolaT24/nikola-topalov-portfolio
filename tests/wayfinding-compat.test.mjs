import test from "node:test";
import assert from "node:assert/strict";
import { nav } from "../scripts/layout.mjs";
import { localizedPath } from "../src/language.ts";
import { mountWayfinding } from "../src/wayfinding.ts";

test("navigation initializes and tracks scrolling in a WebView without findLast", (t) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    Array.prototype,
    "findLast",
  );
  Object.defineProperty(Array.prototype, "findLast", {
    ...descriptor,
    value: undefined,
  });
  t.after(() => Object.defineProperty(Array.prototype, "findLast", descriptor));

  const listeners = new Map();
  const viewport = {
    scrollY: 0,
    getComputedStyle: () => ({
      scrollPaddingTop: "80px",
      scrollMarginTop: "64px",
    }),
    addEventListener: (type, fn) => listeners.set(type, fn),
  };
  const names = ["work", "profile", "contact"];
  const links = names.map((name) => {
    const attrs = new Map();
    return {
      hash: "#" + name,
      attrs,
      setAttribute: (key, value) => attrs.set(key, value),
      removeAttribute: (key) => attrs.delete(key),
    };
  });
  const sections = new Map(
    names.map((name, i) => [
      name,
      {
        setAttribute() {},
        getBoundingClientRect: () => ({ top: 500 * i - viewport.scrollY }),
      },
    ]),
  );
  const document = {
    body: { classList: { contains: () => true } },
    querySelectorAll: () => links,
    getElementById: (name) => sections.get(name),
    querySelector: () => null,
    documentElement: { scrollHeight: 1500 },
    addEventListener() {},
  };
  Object.assign(globalThis, { document, window: viewport, innerHeight: 600 });
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.innerHeight;
  });
  const active = () =>
    links
      .filter((link) => link.attrs.has("aria-current"))
      .map((link) => link.hash);

  mountWayfinding();
  assert.deepEqual(active(), ["#work"]);
  viewport.scrollY = 500;
  listeners.get("scroll")();
  assert.deepEqual(active(), ["#profile"]);
  viewport.scrollY = 900;
  listeners.get("scroll")();
  assert.deepEqual(active(), ["#contact"]);

  // A phone in landscape has a 90px probe, but #profile lands at y = 144px.
  globalThis.innerHeight = 300;
  viewport.scrollY = 500 - 144;
  listeners.get("resize")();
  assert.deepEqual(active(), ["#profile"]);
  viewport.scrollY -= 20;
  listeners.get("scroll")();
  assert.deepEqual(active(), ["#work"]);
});

test("homepage section links preserve shared state and interior links return to the correct edition", () => {
  const links = (path) =>
    Array.from(
      nav("Overview", path).matchAll(/href="([^"]+)" data-nav=/g),
      (match) => match[1],
    );
  for (const locale of ["en", "de"]) {
    const home = localizedPath("/", locale);
    const shared = new URL(
      home + "?view=full&route=ui&topic=swing#map",
      "https://portfolio.example",
    );
    for (const fragment of links("/")) {
      const next = new URL(localizedPath(fragment, locale), shared);
      assert.equal(next.pathname, home);
      assert.equal(next.search, shared.search);
    }
    const resume = new URL(localizedPath("/resume/", locale), shared);
    for (const href of links("/resume/")) {
      assert.equal(new URL(localizedPath(href, locale), resume).pathname, home);
    }
  }
});
