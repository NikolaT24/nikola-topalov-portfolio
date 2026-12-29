import test from "node:test";
import assert from "node:assert/strict";
import { serveAsset } from "../server/static.ts";
const item = {
    bytes: btoa("Nikola"),
    mime: "text/html; charset=utf-8",
    etag: '"known"',
  },
  missing = { ...item, bytes: btoa("Missing"), etag: '"missing"' };
const files = {
  "/": item,
  "/work/eventy/": item,
  "/downloads/file.pdf": { ...item, mime: "application/pdf" },
};
const get = (p, options) =>
  serveAsset(
    new Request("https://portfolio.example" + p, options),
    files,
    missing,
  );
test("portfolio document serves with safe content type and validators", async () => {
  const r = get("/");
  assert.equal(r.status, 200);
  assert.equal(await r.text(), "Nikola");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("cache-control"), "no-cache");
});
test("embedded UTF-8 and binary assets preserve the exact response bytes", async () => {
  const text = "\uFEFF𝑛₃\r\nПример";
  const binary = new Uint8Array([0, 0x7f, 0xff, 0x80]);
  const resources = {
    "/math": { text, mime: "text/plain; charset=utf-8", etag: '"formula"' },
    "/binary": {
      bytes: Buffer.from(binary).toString("base64"),
      mime: "application/octet-stream",
      etag: '"bytes"',
    },
  };
  for (const [pathname, expected] of [
    ["/math", new TextEncoder().encode(text)],
    ["/binary", binary],
  ]) {
    const response = serveAsset(
      new Request("https://portfolio.example" + pathname),
      resources,
      missing,
    );
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), expected);
    assert.equal(response.headers.get("etag"), resources[pathname].etag);
  }
});
test("path canonicalization preserves query parameters", () => {
  const r = get("/work/eventy?q=engineering");
  assert.equal(r.status, 308);
  assert.equal(
    r.headers.get("location"),
    "https://portfolio.example/work/eventy/?q=engineering",
  );
});
test("retired edition links resolve to the English document with the same query", () => {
  for (const method of ["GET", "HEAD"]) {
    for (const [path, destination] of [
      ["/bg", "/"],
      ["/bg/", "/"],
      ["/bg/work/eventy", "/work/eventy/"],
      ["/bg/work/eventy/", "/work/eventy/"],
    ]) {
      const query = "?view=full&topic=scope%2Fdetail";
      const r = get(path + query, { method });
      assert.equal(r.status, 308);
      assert.equal(
        r.headers.get("location"),
        "https://portfolio.example" + destination + query,
      );
    }
  }
  for (const path of [
    "/bg/unknown/",
    "/bg//example.org/",
    "/bg/downloads/file.pdf",
    "/bground/",
  ]) {
    const response = get(path);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("location"), null);
    assert.equal(response.headers.get("content-language"), "en");
  }
  assert.equal(get("/bg/", { method: "POST" }).status, 405);
});
test("missing paths return a real 404", async () => {
  const r = get("/unknown");
  assert.equal(r.status, 404);
  assert.equal(await r.text(), "Missing");
});
test("localized recovery pages keep the HTTP error status on direct and conditional visits", async () => {
  for (const locale of ["en", "de"]) {
    const prefix = locale === "en" ? "" : "/" + locale;
    const errorPath = prefix + "/404.html";
    const content = {
      text: locale + " error page",
      mime: item.mime,
      etag: '"error"',
    };
    for (const path of [errorPath, prefix + "/unavailable/"]) {
      for (const method of ["GET", "HEAD"]) {
        const response = serveAsset(
          new Request("https://portfolio.example" + path, {
            method,
            headers: { "if-none-match": content.etag },
          }),
          { [errorPath]: content },
          missing,
        );
        assert.equal(response.status, 404);
        assert.equal(response.headers.get("content-language"), locale);
        assert.equal(
          await response.text(),
          method === "HEAD" ? "" : content.text,
        );
      }
    }
  }
});
test("conditional requests avoid transferring unmodified documents", async () => {
  for (const match of ['"other", W/"known"', "*"]) {
    const r = get("/", { headers: { "if-none-match": match } });
    assert.equal(r.status, 304);
    assert.equal(await r.text(), "");
  }
});
test("downloads are attachments and static HEAD requests have no body", async () => {
  const r = get("/downloads/file.pdf", { method: "HEAD" });
  assert.equal(r.headers.get("cache-control"), "no-cache");
  assert.equal(
    r.headers.get("content-disposition"),
    'attachment; filename="file.pdf"',
  );
  assert.equal(await r.text(), "");
});
test("résumé preview opens inline while direct downloads keep their filename", async () => {
  for (const [suffix, expected] of [
    ["", "attachment"],
    ["?v=abc&view=inline", "inline"],
  ]) {
    const response = get("/downloads/file.pdf" + suffix);
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-disposition"),
      expected + '; filename="file.pdf"',
    );
    assert.equal(response.headers.get("content-type"), "application/pdf");
    assert.equal(response.headers.get("content-length"), "6");
    assert.equal(response.headers.get("accept-ranges"), "bytes");
    assert.equal(await response.text(), "Nikola");
  }
  const missingFile = get("/downloads/nonexistent.pdf?view=inline");
  assert.equal(missingFile.status, 404);
  assert.equal(missingFile.headers.get("content-disposition"), null);
  assert.match(missingFile.headers.get("content-type"), /text\/html/);
});

test("source previews preserve the file as plain text and leave archives downloadable", async () => {
  const cases = [
    ["InvoiceReview.java", "text/plain; charset=utf-8", "class Review<T> {}"],
    ["bench.cpp", "text/plain; charset=utf-8", "#include <chrono>"],
    ["baseline.py", "text/plain; charset=utf-8", "print('résumé')"],
    [
      "fix.patch",
      "text/x-diff; charset=utf-8",
      "+ static final int count = 2;",
    ],
    ["metrics.json", "application/json; charset=utf-8", '{"line":"<tag>"}'],
  ];
  for (const [name, mime, text] of cases) {
    const path = "/downloads/" + name;
    const items = { [path]: { text, mime, etag: '"source"' } };
    const getFile = (suffix) =>
      serveAsset(
        new Request("https://portfolio.example" + path + suffix),
        items,
        missing,
      );
    const preview = getFile("?view=inline");
    assert.equal(
      preview.headers.get("content-disposition"),
      'inline; filename="' + name + '"',
    );
    assert.equal(
      preview.headers.get("content-type"),
      "text/plain; charset=utf-8",
    );
    assert.equal(preview.headers.get("x-content-type-options"), "nosniff");
    assert.equal(await preview.text(), text);
    const download = getFile("");
    assert.equal(download.headers.get("content-type"), mime);
    assert.equal(
      download.headers.get("content-disposition"),
      'attachment; filename="' + name + '"',
    );
    assert.equal(await download.text(), text);
  }
  for (const [name, data] of [
    ["all.zip", { ...item, mime: "application/zip" }],
    [
      "page.html",
      { text: "<p>Example</p>", mime: "text/html", etag: '"html"' },
    ],
  ]) {
    const path = "/downloads/" + name;
    const r = serveAsset(
      new Request("https://portfolio.example" + path + "?view=inline"),
      { [path]: data },
      missing,
    );
    assert.equal(
      r.headers.get("content-disposition"),
      'attachment; filename="' + name + '"',
    );
  }
});
test("PDF byte windows return matching payloads and recover from stale readers", async () => {
  const request = (range, headers = {}, method = "GET") =>
    get("/downloads/file.pdf?view=inline", {
      method,
      headers: { range, ...headers },
    });
  for (const [range, expected, bounds] of [
    ["bytes=0-1", "Ni", "0-1"],
    ["bytes=2-", "kola", "2-5"],
    ["bytes=-2", "la", "4-5"],
    ["bytes=3-99", "ola", "3-5"],
    ["bytes=-30", "Nikola", "0-5"],
  ]) {
    const r = request(range, { "if-range": '"known"' });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get("content-range"), "bytes " + bounds + "/6");
    assert.equal(r.headers.get("content-length"), String(expected.length));
    assert.equal(await r.text(), expected);
  }
  for (const range of ["bytes=6-", "bytes=-0", "bytes=4-2"]) {
    const r = request(range);
    assert.equal(r.status, 416);
    assert.equal(r.headers.get("content-range"), "bytes */6");
    assert.equal(await r.text(), "");
  }
  for (const r of [
    request("bytes=0-1", { "if-range": '"previous"' }),
    request("bytes=0-1", { "if-range": 'W/"known"' }),
    request("bytes=0-1,4-5"),
    request("pages=1-2"),
  ]) {
    assert.equal(r.status, 200);
    assert.equal(await r.text(), "Nikola");
  }
  const head = request("bytes=0-1", {}, "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-length"), "6");
  assert.equal(await head.text(), "");
  assert.equal(
    request("bytes=0-1", { "if-none-match": '"known"' }).status,
    304,
  );
});
test("only GET and HEAD are accepted on pages", () => {
  assert.equal(get("/", { method: "POST" }).status, 405);
});
test("content-versioned browser modules are immutable and stale aliases recover using the current graph", async () => {
  const sha = "1234567890abcdef",
    module = { ...item, mime: "text/javascript; charset=utf-8" };
  const request = (path) =>
    serveAsset(
      new Request("https://portfolio.example" + path),
      { "/js/engineering/views.js": module },
      missing,
      sha,
    );
  const current = request("/client/" + sha + "/js/engineering/views.js");
  assert.equal(current.status, 200);
  assert.match(current.headers.get("cache-control"), /immutable/);
  const old = request("/client/1111111111111111/js/engineering/views.js?run=1");
  assert.equal(old.status, 307);
  assert.equal(
    old.headers.get("location"),
    "https://portfolio.example/client/" +
      sha +
      "/js/engineering/views.js?run=1",
  );
  assert.equal(old.headers.get("cache-control"), "no-store");
  assert.equal(request("/client/" + sha + "/js/never.js").status, 404);
  assert.equal(
    request("/js/engineering/views.js").headers.get("cache-control"),
    "no-cache",
  );
});
test("mobile LinkedIn entries reach a script-free page once and keep their locale and query", () => {
  const entries = {
    "/": item,
    "/linkedin/": item,
    "/de/": item,
    "/de/linkedin/": item,
  };
  function visit(path, agent, referer) {
    const headers = { "user-agent": agent };
    if (referer) headers.referer = referer;
    return serveAsset(
      new Request("https://portfolio.example" + path, { headers }),
      entries,
      missing,
    );
  }
  const mobile = "Mozilla/5.0 (Linux; Android) Mobile";
  const linkedin = mobile + " LinkedInApp/4.2";
  const tagged = visit("/de/?trk=profile", linkedin);
  assert.equal(tagged.status, 302);
  assert.equal(
    tagged.headers.get("location"),
    "https://portfolio.example/de/linkedin/?trk=profile",
  );
  assert.match(tagged.headers.get("cache-control"), /no-store/);
  assert.match(tagged.headers.get("vary"), /User-Agent/);
  assert.equal(
    visit("/", mobile, "https://www.linkedin.com/feed/").status,
    302,
  );
  assert.equal(visit("/linkedin/", linkedin).status, 200);
  assert.equal(
    visit("/?view=full", linkedin, "https://www.linkedin.com/").status,
    200,
  );
  assert.equal(
    visit("/", linkedin, "https://portfolio.example/resume/").status,
    200,
  );
  assert.equal(visit("/", mobile, "https://notlinkedin.com/").status, 200);
  assert.equal(visit("/", "LinkedInBot/1.0").status, 200);
  assert.equal(
    visit("/", "Mozilla/5.0", "https://www.linkedin.com/").status,
    200,
  );
});
