import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import worker from "../dist/server/index.js";
import { benchmarkHighlight } from "./eventy-benchmark.mjs";
import {
  email,
  github,
  linkedin,
  phoneHref,
  projects,
} from "../src/catalog.ts";

const origin = "https://portfolio.example";
const fetchPath = async (path) =>
  worker.fetch(new Request(new URL(path, origin)));
const englishPages = [
  "/accentmirror/",
  "/",
  "/resume/",
  "/files/",
  "/linkedin/",
  "/work/paper-trail/",
  "/work/keyframe/",
  "/work/parallax/",
  ...projects.map((p) => "/work/" + p.id + "/"),
  "/engineering/concurrency/",
  "/engineering/precision/",
  "/engineering/structures/",
];
const pages = ["", "/de"].flatMap((prefix) =>
  englishPages.map((path) => prefix + path),
);
const documents = new Map(),
  documentIds = new Map(),
  assets = new Set(),
  fragments = [];
for (const route of pages) {
  const res = await fetchPath(route);
  assert.equal(res.status, 200, route);
  const html = await res.text();
  assert.doesNotMatch(
    html,
    /hreflang="bg"|lang="bg"|bg_BG|\/bg\/|-bg\.(?:pdf|jpg)|value="bg-BG"/,
    route,
  );
  for (const language of ["en", "de"])
    assert.ok(
      html.includes('rel="alternate" hreflang="' + language + '"'),
      route,
    );
  documents.set(route, html);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  const uniqueIds = new Set(ids);
  assert.equal(uniqueIds.size, ids.length, "Duplicate element ID on " + route);
  documentIds.set(route, uniqueIds);
  for (const [, attribute, target] of html.matchAll(
    /\s(aria-controls|aria-describedby|aria-labelledby)="([^"]+)"/g,
  )) {
    for (const id of target.split(/\s+/)) {
      assert.ok(
        uniqueIds.has(id),
        `${route} ${attribute} references missing #${id}`,
      );
    }
  }
  assert.equal(
    (html.match(/<h1(?:\s|>)/g) || []).length,
    1,
    "One main heading on " + route,
  );
  for (const [anchor] of html.matchAll(/<a\s[^>]*>/g)) {
    const href = anchor.match(/\bhref="([^"]+)"/)?.[1];
    assert.ok(href?.trim() && href !== "#", "Empty link on " + route);
    assert.ok(
      ["http:", "https:", "mailto:", "tel:"].includes(
        new URL(href, origin + route).protocol,
      ),
      "Unexpected link scheme on " + route,
    );
    const url = new URL(href, origin + route);
    if (!["http:", "https:"].includes(url.protocol) || url.origin === origin) {
      assert.doesNotMatch(anchor, /target="_blank"/, route + " " + href);
      continue;
    }
    assert.match(anchor, /target="_blank"/, route + " " + href);
    assert.match(anchor, /rel="noopener noreferrer"/, route + " " + href);
  }
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = new URL(match[1].replaceAll("&amp;", "&"), origin + route);
    if (url.origin !== origin) continue;
    assets.add(url.pathname + url.search);
    if (url.hash) fragments.push([url.pathname, url.hash.slice(1)]);
  }
  for (const match of html.matchAll(/srcset="([^"]+)"/g))
    for (const item of match[1].split(","))
      assets.add(item.trim().split(/\s+/)[0]);
}
// Keep the directory, featured projects, and reproducible downloads in sync.
const repositories = [
  "AccentMirror",
  "Keyframe",
  "Parallax",
  "nikola-topalov-portfolio",
  "Attendance-List",
  "Computer-Networks",
  "Data-Mining",
  "Differential-Equations-Project",
  "Eventy_OOP_Practicum",
  "Fractals",
  "Geometry",
  "Geometry-Java-Project",
  "Geometry-Tool-Project",
  "Greeting-Cards-WEB",
  "Interactive-Bezier-Curve-Visualizer",
  "NikolaT24",
  "Paper-Trail",
  "TeX-Projects",
].sort();
for (const [route, html] of documents) {
  assert.doesNotMatch(html, /href="[^"]+\.patch[?#"]/i, route);
  const links = [
    ...html.matchAll(/href="https:\/\/github\.com\/NikolaT24\/([^/"?#]+)/g),
  ].map(([, name]) => name);
  for (const name of links)
    assert.ok(
      repositories.includes(name),
      route + " links to unknown repository " + name,
    );
  if (route.endsWith("/files/"))
    assert.deepEqual(links.sort(), repositories, route);
}
for (const prefix of ["", "/de"]) {
  const listing = documents.get(prefix + "/files/");
  for (const path of [
    "SeatingPlan.cpp",
    "eventy-reservations-check.cpp",
    "mining-clustering-check.py",
    "mining-baseline.py",
    "geometry-engine.zip",
    "paper-trail.zip",
    "parallax.zip",
    "keyframe.zip",
    "procurement-workbench.zip",
  ]) {
    assert.ok(
      listing.includes('href="/downloads/' + path + '" download'),
      path,
    );
  }
  for (const project of projects.filter((p) =>
    p.source.startsWith(github + "/"),
  )) {
    assert.ok(
      documents
        .get(prefix + "/work/" + project.id + "/")
        .includes('href="' + project.source + '"'),
      project.id,
    );
  }
  for (const route of ["/", "/resume/", "/linkedin/"]) {
    const html = documents.get(prefix + route);
    for (const time of [
      benchmarkHighlight.original,
      benchmarkHighlight.patched,
    ]) {
      const label = prefix ? time.replace(".", ",") : time;
      assert.ok(
        html.includes(label),
        prefix + route + " needs the current Eventy measurement " + label,
      );
    }
  }
}
for (const path of englishPages) {
  const prior = await fetchPath("/bg" + path + "?view=full");
  assert.equal(prior.status, 308, path);
  assert.equal(prior.headers.get("location"), origin + path + "?view=full");
}
for (const path of [
  "/downloads/Nikola-Topalov-Resume-bg.pdf",
  "/media/social-cover-bg.jpg",
  "/media/prints/bg/eventy.svg",
  "/js/locale/bg/home.js",
  "/js/phrases/bg/home.js",
])
  assert.equal((await fetchPath(path)).status, 404, path);
const sitemap = await fetchPath("/sitemap.xml");
assert.equal(sitemap.status, 200);
assert.doesNotMatch(await sitemap.text(), /\/bg\//);
// A shared finding must arrive in the first HTML response, including in an
// in-app client that never starts JavaScript. Exercise the real packaged Worker.
for (const prefix of ["", "/de"]) {
  const route = prefix + "/work/paper-trail/";
  const validators = new Set();
  for (let mask = 0; mask < 16; mask++) {
    const url = new URL(route + "?evidence=" + mask, origin);
    const response = await worker.fetch(new Request(url));
    const markup = await response.text();
    const verdict =
      mask === 15 ? "consistent" : [3, 6, 7].includes(mask) ? "hold" : "review";
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-language"),
      prefix.slice(1) || "en",
    );
    assert.ok(
      markup.includes('id="decision-verdict" data-state="' + verdict + '"'),
    );
    const seed = JSON.parse(
      markup.match(/id="decision-initial">([^<]+)<\/script>/)[1],
    );
    assert.deepEqual([seed.mask, seed.verdict], [mask, verdict]);
    const checked = [
      ...markup.matchAll(
        /<input type="checkbox" data-bit="(\d+)" checked disabled>/g,
      ),
    ].reduce((bits, match) => bits | Number(match[1]), 0);
    assert.equal(checked, mask, String(url));
    const etag = response.headers.get("etag");
    assert.ok(
      etag && !validators.has(etag),
      "Expected a distinct shared-file validator",
    );
    validators.add(etag);
    const head = await worker.fetch(new Request(url, { method: "HEAD" }));
    assert.equal(head.headers.get("etag"), etag);
    assert.equal(await head.text(), "");
    const fresh = await worker.fetch(
      new Request(url, { headers: { "if-none-match": etag } }),
    );
    assert.equal(fresh.status, 304);
    assert.equal(await fresh.text(), "");
  }
  assert.equal(
    await (await fetchPath(route + "?evidence=invalid")).text(),
    documents.get(route),
  );
}
for (const [route, id] of fragments)
  assert.ok(
    documentIds.get(route)?.has(decodeURIComponent(id)),
    "Broken fragment: " + route + "#" + id,
  );
// Follow relative dependencies as well as entry files. A missing lazy module
// otherwise leaves its button visible and silently disables the interaction.
for (const route of assets) {
  const response = await fetchPath(route);
  assert.equal(response.status, 200, "Broken resource: " + route);
  const mime = response.headers.get("content-type") || "";
  if (!mime.includes("javascript") && !mime.includes("text/css")) continue;
  const source = await response.text();
  const references = mime.includes("javascript")
    ? source.matchAll(
        /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](\.{1,2}\/[^"']+)["']/g,
      )
    : source.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g);
  for (const [, reference] of references) {
    if (reference.startsWith("#")) continue;
    const url = new URL(reference, new URL(route, origin));
    if (url.origin === origin) assets.add(url.pathname + url.search);
  }
}
// A returning visitor should see the diagram that matches this release's project story.
for (const href of assets) {
  const url = new URL(href, origin);
  if (!url.pathname.startsWith("/media/prints/")) continue;
  const response = await fetchPath(href);
  assert.equal(response.headers.get("content-type"), "image/svg+xml");
  assert.equal(
    url.searchParams.get("v"),
    response.headers.get("etag")?.slice(1, 13),
    href,
  );
}
// A worker can return status 200 for a URL that still cannot be viewed or saved.
// Exercise each exact download and preview query as emitted by the HTML.
for (const href of assets) {
  const url = new URL(href, origin);
  if (!url.pathname.startsWith("/downloads/")) continue;
  const response = await fetchPath(href);
  const inline = url.searchParams.get("view") === "inline";
  const disposition = response.headers.get("content-disposition");
  const filename = url.pathname.split("/").at(-1);
  assert.equal(
    disposition,
    (inline ? "inline" : "attachment") + '; filename="' + filename + '"',
    href,
  );
  const data = Buffer.from(await response.arrayBuffer());
  assert.ok(data.length > 0, href);
  if (filename.endsWith(".pdf")) {
    assert.equal(response.headers.get("content-type"), "application/pdf", href);
    assert.equal(data.subarray(0, 5).toString(), "%PDF-", href);
  } else if (filename.endsWith(".zip")) {
    assert.equal(response.headers.get("content-type"), "application/zip", href);
    assert.equal(data.readUInt32LE(0), 0x04034b50, href);
  } else if (inline) {
    assert.match(response.headers.get("content-type"), /^text\/plain\b/, href);
  }
}
for (const prefix of ["", "/de"]) {
  const path = prefix + "/linkedin/";
  const markup = documents.get(path);
  const resume = documents.get(prefix + "/resume/");
  const pdf =
    "/downloads/Nikola-Topalov-Resume" + (prefix ? "-de" : "") + ".pdf";
  const svg = "/media/resume-" + (prefix ? "de" : "en") + ".svg";
  assert.ok(resume.includes('class="cv-switch" href="#preview"'));
  assert.ok(resume.includes('class="cv-switch" href="#main"'));
  const attachment = await fetchPath(pdf);
  assert.match(attachment.headers.get("content-disposition"), /^attachment;/);
  const inline = await fetchPath(pdf + "?view=inline");
  assert.match(inline.headers.get("content-disposition"), /^inline;/);
  const bytes = Buffer.from(await attachment.arrayBuffer());
  assert.ok(
    bytes.equals(Buffer.from(await inline.arrayBuffer())),
    pdf + " differs when opened",
  );
  const digest = createHash("sha256").update(bytes).digest("hex");
  const revision = digest.slice(0, 12);
  const download = pdf + "?v=" + revision;
  const open = pdf + "?view=inline&amp;v=" + revision;
  assert.ok(markup.includes('class="pdf" href="' + download + '"'));
  assert.ok(documents.get(prefix + "/").includes('href="' + download + '"'));
  assert.equal(
    resume.split('class="cv-download" href="' + download + '" download')
      .length - 1,
    2,
    download,
  );
  assert.equal(resume.split('href="' + open + '"').length - 1, 2, open);
  const drawing = await (await fetchPath(svg)).text();
  const previewVersion = createHash("sha256")
    .update(drawing)
    .digest("hex")
    .slice(0, 12);
  assert.ok(resume.includes('src="' + svg + "?v=" + previewVersion + '"'));
  assert.ok(
    drawing.startsWith("<!-- pdf-sha256 " + digest + " -->"),
    "Refresh the PDF preview with scripts/resume-preview.py",
  );
  assert.doesNotMatch(drawing, /<script\b|href="(?!#)/i);
  const overlay = resume.split('<div class="cv-page">')[1].split("</div>")[0];
  const directory = resume
    .split('<details class="cv-directory">')[1]
    .split("</details>")[0];
  const publicOrigin = "https://nikolatopalov.com";
  const expected = [
    "mailto:" + email,
    phoneHref,
    github,
    linkedin,
    ...[
      "/",
      "/work/paper-trail/",
      "/work/paper-trail/#reference-check",
      "/accentmirror/",
      "/work/parallax/#experiment",
      "/work/keyframe/#experiment",
      "/work/procurement-workbench/#lost-reply",
      "/work/data-mining/#case-evidence",
      "/work/eventy/#performance",
      "/work/geometry-engine/#case-evidence",
    ].map((route) => publicOrigin + prefix + route),
  ].sort();
  const projectsSection = resume
    .split('id="cv-projects"')[1]
    .split("</section>")[0];
  const projectLinks = [...projectsSection.matchAll(/<a href="([^"]+)"/g)]
    .map((match) => new URL(match[1], publicOrigin).href)
    .sort();
  assert.deepEqual(
    projectLinks,
    expected.filter(
      (url) => url.includes("/work/") || url.endsWith("/accentmirror/"),
    ),
    pdf + " project links must match the text version",
  );
  for (const section of [overlay, directory]) {
    const destinations = Array.from(
      section.matchAll(/<a href="([^"]+)"/g),
      (m) => new URL(m[1], publicOrigin).href,
    );
    assert.deepEqual(
      destinations.sort(),
      expected,
      pdf + " preview destinations",
    );
  }
  // ReportLab serializes the annotations as plain URI actions even when
  // the page contents are compressed. Verify the file a visitor receives.
  const raw = bytes.toString("latin1");
  const actions = Array.from(
    raw.matchAll(
      /\/S\s*\/URI\s*\/Type\s*\/Action\s*\/URI\s*\(([^()]+)\)\s*>>\s*\/Border\s*\[[^\]]*\]\s*\/Rect\s*\[\s*([\d .]+)\]\s*\/Subtype\s*\/Link/g,
    ),
  );
  assert.deepEqual(
    actions.map((m) => m[1]).sort(),
    expected,
    pdf + " embedded links",
  );
  const [, width, height] = raw.match(
    /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/,
  );
  const boxes = Array.from(
    overlay.matchAll(
      /style="left:([\d.]+)%;top:([\d.]+)%;width:([\d.]+)%;height:([\d.]+)%"/g,
    ),
  );
  assert.equal(boxes.length, actions.length);
  const targets = Array.from(
    overlay.matchAll(/<a href="([^"]+)"/g),
    (match) => new URL(match[1], publicOrigin).href,
  );
  for (const [i, match] of actions.entries()) {
    assert.equal(
      targets[i],
      match[1],
      "Different link behind the same PDF label",
    );
    const [x0, y0, x1, y1] = match[2].trim().split(/\s+/).map(Number);
    assert.ok(
      x0 >= 0 &&
        x1 > x0 &&
        x1 <= Number(width) &&
        y0 >= 0 &&
        y1 > y0 &&
        y1 <= Number(height),
    );
    const coords = [
      x0 / width,
      1 - y1 / height,
      (x1 - x0) / width,
      (y1 - y0) / height,
    ];
    assert.ok(
      coords.every(
        (n, j) => Math.abs(n * 100 - Number(boxes[i][j + 1])) < 0.001,
      ),
      "Misaligned link " + match[1],
    );
  }
  assert.doesNotMatch(
    markup,
    /<(script|canvas|iframe|video)\b/i,
    path + " must work as plain HTML",
  );
  assert.doesNotMatch(
    markup,
    /@font-face|rel="(?:modulepreload|preload)"/i,
    path + " should not start large background loads",
  );
  assert.ok(
    gzipSync(markup).length <= 6 * 1024,
    path + " exceeds its lightweight HTML budget",
  );
  assert.ok(
    markup.includes(prefix + "/?view=full"),
    "Missing full portfolio link on " + path,
  );
}
const evaluation = await fetchPath("/api/v1/evidence/evaluation");
assert.equal(evaluation.status, 200);
assert.ok((await evaluation.json()).caseCount > 0);
// Replay the shipped cards, not the source fixtures. The language, question,
// ranking and citations must survive both translation and packaging.
async function retrieve(query, mode, stage, omit) {
  const response = await worker.fetch(
    new Request(origin + "/api/v1/evidence/retrieve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, mode, stage, omit }),
    }),
  );
  assert.equal(response.status, 200);
  return response.json();
}
for (const prefix of ["", "/de"]) {
  const home = documents.get(prefix + "/");
  const headline = home.match(/class="recruiter-example">([^<]+?\?)/)[1];
  for (const stage of ["before", "after"]) {
    const example = await retrieve(headline, "hybrid", stage);
    assert.deepEqual(example.citations, ["PO-1042", "INV-204"], headline);
  }
  const page = documents.get(prefix + "/work/paper-trail/");
  const seen = new Set();
  const replayTags = new Set();
  for (const block of page.split('<div class="compare-block"').slice(1)) {
    const [, topic, stage] = block.match(
      /data-topic="(\w+)" data-at-stage="(before|after)"/,
    );
    for (const row of block.split('<div class="compare-row">').slice(1)) {
      const [, language, query] = row.match(
        /lang="(en|de)"><b>\w+<\/b><span>([^<]+)<\/span>/,
      );
      for (const [, mode, status, cell] of row.matchAll(
        /data-run="(keyword|hybrid)" data-status="(\w+)"[^>]*>([\s\S]*?)<\/button>/g,
      )) {
        const key = [topic, stage, language, mode].join("/");
        seen.add(key);
        const trace = await retrieve(query, mode, stage);
        const hits = [
          ...cell.matchAll(
            /<span( class="compare-cite")?><bdi translate="no">([^<]+)<\/bdi>/g,
          ),
        ];
        assert.equal(trace.status, status, key);
        assert.deepEqual(
          trace.ranked.slice(0, 3).map((hit) => hit.id),
          hits.map((hit) => hit[2]),
          key,
        );
        assert.deepEqual(
          [...trace.citations].sort(),
          hits
            .filter((hit) => hit[1])
            .map((hit) => hit[2])
            .sort(),
          key,
        );
        if (stage === "before")
          assert.ok(!trace.prompt.includes("GR-118"), key);
        const path =
          prefix +
          "/work/paper-trail/?compare=" +
          topic +
          "-" +
          stage +
          "&replay=" +
          language +
          "-" +
          mode +
          "&evidence=15";
        const replay = await fetchPath(path);
        assert.equal(replay.status, 200);
        replayTags.add(replay.headers.get("etag"));
        const html = await replay.text();
        const checkTable = async (target, original) => {
          const other = topic === "payment" ? "variance" : "payment";
          const when = stage === "after" ? "before" : "after";
          const split = target.replace(
            "?compare=",
            "?compare=" + other + "-" + when + "&finding=",
          );
          const response = await fetchPath(split);
          const text = await response.text();
          assert.equal(response.status, 200);
          assert.ok(
            text.includes('name="compare-topic" value="' + other + '" checked'),
            split,
          );
          assert.ok(
            text.includes('name="compare-stage" value="' + when + '" checked'),
            split,
          );
          const finding = (body) =>
            body.replace(/<section class="pt-compare"[\s\S]*?<\/section>/, "");
          assert.equal(finding(text) === finding(original), true, split);
        };
        await checkTable(path, html);
        const question = html.match(
          /id="pt-current" translate="no" lang="(\w+)">([\s\S]*?)<\/p>/,
        );
        assert.equal(question[1], language, key);
        assert.equal(question[2].replace(/<[^>]+>/g, ""), query, key);
        assert.ok(
          html.includes(
            'id="pt-verdict" class="pt-verdict" data-status="' + status + '"',
          ),
          key,
        );
        assert.ok(
          html.includes('name="mode" value="' + mode + '" checked'),
          key,
        );
        assert.ok(
          html.includes('name="compare-stage" value="' + stage + '" checked'),
          key,
        );
        assert.ok(
          html.includes('id="decision-verdict" data-state="consistent"'),
          key,
        );
        assert.equal(
          html.includes('id="source-GR-118" hidden'),
          stage === "before",
          key,
        );
        const sources = [
          ...html.matchAll(
            /<li data-source="([^"]+)" data-at="[^"]+" data-cited>/g,
          ),
        ];
        assert.deepEqual(
          sources.map((m) => m[1]).sort(),
          [...trace.citations].sort(),
          key,
        );
        const shown = html.match(/id="pt-top-list">([\s\S]*?)<\/ol>/)[1];
        assert.deepEqual(
          [...shown.matchAll(/href="#source-([^"]+)"/g)].map((m) => m[1]),
          hits.map((h) => h[2]),
          key,
        );
        if (stage === "after") {
          const omitted = await retrieve(query, mode, stage, "GR-118");
          const link = path.replace("&evidence=", "-withheld&evidence=");
          const answer = await fetchPath(link);
          const markup = await answer.text();
          await checkTable(link, markup);
          assert.equal(answer.status, 200);
          assert.notEqual(
            answer.headers.get("etag"),
            replay.headers.get("etag"),
          );
          assert.ok(markup.includes('id="pt-count">5</strong>'), link);
          assert.ok(markup.includes('id="source-GR-118" hidden'), link);
          assert.ok(
            markup.includes('name="omit" value="GR-118" checked'),
            link,
          );
          assert.ok(markup.includes('id="pt-omitted">'), link);
          assert.ok(
            markup.includes(
              'id="pt-verdict" class="pt-verdict" data-status="' +
                omitted.status +
                '"',
            ),
            link,
          );
          assert.ok(
            markup.includes('id="decision-verdict" data-state="consistent"'),
            link,
          );
          assert.ok(
            !markup
              .match(/id="pt-prompt"[^>]*>([\s\S]*?)<\/pre>/)[1]
              .includes("GR-118"),
            link,
          );
          const cited = [
            ...markup.matchAll(
              /<li data-source="([^"]+)" data-at="[^"]+" data-cited>/g,
            ),
          ];
          assert.deepEqual(
            cited.map((m) => m[1]).sort(),
            [...omitted.citations].sort(),
            link,
          );
          if (topic === "delivery")
            assert.equal(omitted.status, "insufficient");
        }
      }
    }
  }
  assert.equal(
    seen.size,
    24,
    "Paper Trail comparison coverage for " + (prefix || "/"),
  );
  assert.equal(replayTags.size, seen.size);
  for (const invalid of [
    "unknown",
    "variance-before&compare=payment-after",
    "__proto__",
  ]) {
    const invalidPage = await fetchPath(
      prefix + "/work/paper-trail/?compare=" + invalid + "&replay=de-hybrid",
    );
    assert.ok(
      (await invalidPage.text()) === page,
      "Unknown or ambiguous replay selector",
    );
  }
}
console.log(
  "Verified 24 Paper Trail searches and 12 withheld-receipt variants in each edition, each with matching and independent comparison settings, plus both homepage questions.",
);
for (const stage of ["before", "after"]) {
  const request = new Request(origin + "/api/v1/evidence/retrieve", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "Were the two extra units delivered?",
      mode: "hybrid",
      stage,
    }),
  });
  const result = await worker.fetch(request);
  assert.equal(result.status, 200);
  const trace = await result.json();
  assert.equal(trace.status, stage === "after" ? "supported" : "insufficient");
  if (stage === "after") assert.ok(trace.citations.includes("GR-118"));
}
const mathFont = await fetchPath("/fonts/portfolio-math.woff2");
const swingFile = await fetchPath("/downloads/InvoiceReview.java");
const swingSource = await fetchPath("/source/InvoiceReview.java");
assert.match(swingSource.headers.get("content-type"), /^text\/plain/);
assert.match(swingFile.headers.get("content-disposition"), /attachment/);
const javaSource = await swingSource.text();
assert.equal(await swingFile.text(), javaSource);
assert.equal(
  (await fetchPath("/media/invoice-swing.png")).headers.get("content-type"),
  "image/png",
);
assert.equal(mathFont.headers.get("content-type"), "font/woff2");
assert.equal(
  Buffer.from(await mathFont.arrayBuffer()).toString("ascii", 0, 4),
  "wOF2",
);
// Only these two modules are needed for the initial English homepage.
const initialModules = ["/js/home.js", "/js/localize.js"];
let initialBytes = 0;
for (const module of initialModules) {
  const script = await fetchPath(module);
  assert.equal(script.status, 200);
  initialBytes += gzipSync(await script.text()).length;
}
assert.ok(
  initialBytes <= 11 * 1024,
  "Initial homepage JavaScript exceeds 11 KiB gzip",
);
const homeGzip = gzipSync(documents.get("/")).length;
for (const prefix of ["", "/de"]) {
  const size = gzipSync(documents.get(prefix + "/")).length;
  assert.ok(
    size <= (prefix === "" ? 12.5 : 15) * 1024,
    "Home document exceeds its language budget: " + prefix,
  );
}
for (const path of [
  "/media/portrait-print-820.webp",
  "/media/nikola-studio.webp",
]) {
  const res = await fetchPath(path);
  assert.equal(res.headers.get("content-type"), "image/webp");
  assert.ok(
    (await res.arrayBuffer()).byteLength < 80 * 1024,
    path + " exceeds the 80 KiB portrait budget.",
  );
}
const bundle = await readFile(
  new URL("../dist/server/index.js", import.meta.url),
);
// Keep the original application budget. Account separately for the new
// project, including the on-demand audio index and reference clips.
const script = bundle.toString();
const manifest = script.match(/^const assets = (\{.*\});$/m)?.[1];
assert.ok(manifest, "Missing asset manifest");
const core = JSON.parse(manifest);
for (const path of Object.keys(core)) {
  if (path.startsWith("/voice/") || path.includes("accentmirror"))
    delete core[path];
}
const coreBytes = gzipSync(
  script.replace(manifest, () => JSON.stringify(core)),
).length;
assert.ok(
  coreBytes < 2560 * 1024,
  "Core exceeds its 2.5 MiB gzip budget: " + coreBytes,
);
assert.ok(
  gzipSync(bundle).length < 3072 * 1024,
  "Complete Worker exceeds 3 MiB gzip",
);
for (const path of pages) {
  const response = await fetchPath(path);
  const isStudio = path.endsWith("/accentmirror/");
  const policy = response.headers.get("permissions-policy");
  assert.equal(
    policy,
    "camera=(), microphone=" +
      (isStudio ? "(self)" : "()") +
      ", geolocation=()",
    path,
  );
  if (isStudio)
    assert.match(
      response.headers.get("content-security-policy"),
      /media-src 'self' blob:/,
    );
}
for (const filename of [
  "demo",
  "capture",
  "intonation",
  "speech",
  "reflect",
  "regions",
  "reference",
  "wav",
]) {
  const response = await fetchPath("/voice/" + filename + ".mjs");
  assert.match(response.headers.get("content-type"), /javascript/);
}
for (const voice of ["us-a", "us-b", "uk-a", "uk-b", "scot-a", "scot-b"]) {
  const clip = await fetchPath("/voice/" + voice + ".mp3");
  assert.equal(clip.headers.get("content-type"), "audio/mpeg");
  assert((await clip.arrayBuffer()).byteLength > 10000);
}
const sourceArchives = new Map([
  [
    "nikola-topalov-portfolio-source.zip",
    [
      "src/catalog.ts",
      "server/workbench.ts",
      "public/voice/regions.mjs",
      "public/voice/uk-a.mp3",
    ],
  ],
  ["procurement-workbench.zip", ["serve.mjs", "server/workbench.ts"]],
  [
    "engineering-labs.zip",
    ["public/downloads/seat-race.cpp", "tests/engineering.test.mjs"],
  ],
  [
    "geometry-engine.zip",
    [
      "pom.xml",
      ".gitignore",
      "docs/hulls.svg",
      "docs/canvas.png",
      "src/main/java/com/nikolat24/geometry/app/GeometryDesktop.java",
      "src/main/java/com/nikolat24/geometry/app/HullCanvas.java",
      "src/test/java/com/nikolat24/geometry/app/GeometryDesktopTest.java",
      "src/main/java/com/nikolat24/geometry/model/Triangle.java",
      "src/test/java/com/nikolat24/geometry/GeometryInvariantsTest.java",
      "src/test/java/com/nikolat24/geometry/app/GeometryLabAppTest.java",
    ],
  ],
  [
    "keyframe.zip",
    [
      "model.ts",
      "model.test.mjs",
      "cli.mjs",
      "cli.test.mjs",
      "lab/README.md",
      "lab/run.sh",
      "lab/.dockerignore",
      "lab/Dockerfile",
      "lab/observed.json",
      "auth-observed.json",
      "lab/probe.mjs",
      "package.json",
      "lab/auth.mjs",
      "lab/auth.test.mjs",
      "lab/dashboard.css",
      "lab/dashboard.mjs",
      "lab/dogstatsd.mjs",
      "lab/drivers.mjs",
      "lab/experiment.mjs",
      "lab/issuer.mjs",
      "lab/worker.mjs",
      "lab/probe.test.mjs",
      "lab/deployment.yaml",
      "keyframe.svg",
    ],
  ],
  [
    "parallax.zip",
    [
      "api.mjs",
      "cli.mjs",
      "demo.mjs",
      "page.mjs",
      "src/scene.ts",
      "src/checker.ts",
      "src/explore.ts",
      "lab/driver.mjs",
      "lab/server.mjs",
      "lab/run.sh",
      "review.mjs",
      "parallax.svg",
    ],
  ],
  ["paper-trail.zip", ["src/evidence/model.ts", "server/evidence.ts"]],
  ["lost-reply.zip", ["src/retry.ts", "scripts/lost-reply/cli.mjs"]],
]);
const listedArchives = [...assets]
  .filter((path) => /^\/downloads\/[^/?#]+\.zip$/.test(path))
  .map((path) => path.split("/").at(-1));
assert.deepEqual(
  new Set(listedArchives),
  new Set(sourceArchives.keys()),
  "Archive checks must cover each listed project",
);
const rights = new Map();
for (const path of ["LICENSE", "NOTICE"]) {
  const contents = await readFile(new URL("../" + path, import.meta.url));
  assert.ok(contents.length, path + " must not be empty");
  rights.set(path, new Uint8Array(contents));
}
for (const [file, route] of [
  ["LICENSE", "/licenses/code.txt"],
  ["NOTICE", "/licenses/notice.txt"],
]) {
  const served = await fetchPath(route);
  assert.equal(served.status, 200);
  assert.deepEqual(
    new Uint8Array(await served.arrayBuffer()),
    rights.get(file),
  );
  for (const prefix of ["", "/de"])
    assert.ok(
      documents.get(prefix + "/files/").includes('href="' + route + '"'),
    );
  assert.deepEqual(
    new Uint8Array(
      await readFile(
        new URL("../scripts/paper-trail/standalone/" + file, import.meta.url),
      ),
    ),
    rights.get(file),
    "Paper Trail must carry the same " + file,
  );
}
for (const [name, required] of sourceArchives) {
  const archive = await fetchPath("/downloads/" + name);
  const bytes = new Uint8Array(await archive.arrayBuffer());
  assert.equal(
    archive.headers.get("etag"),
    '"' + createHash("sha256").update(bytes).digest("hex").slice(0, 24) + '"',
    name,
  );
  const files = unzipSync(bytes);
  for (const [path, expected] of rights)
    assert.deepEqual(
      files[path],
      expected,
      name + " must include the current " + path,
    );
  if (name === "keyframe.zip" || name === "parallax.zip") {
    for (const entry of required)
      assert.deepEqual(
        files[entry],
        new Uint8Array(
          await readFile(
            new URL(
              "../src/" + name.slice(0, -4) + "/" + entry,
              import.meta.url,
            ),
          ),
        ),
      );
  }
  if (name === "geometry-engine.zip") {
    const screenshot = await fetchPath("/media/geometry-canvas.png");
    assert.equal(screenshot.headers.get("content-type"), "image/png");
    assert.deepEqual(
      new Uint8Array(await screenshot.arrayBuffer()),
      files["docs/canvas.png"],
    );
    for (const prefix of ["", "/de"]) {
      const page = documents.get(prefix + "/work/geometry-engine/");
      assert.ok(page.includes('id="hull-clear"'));
      assert.ok(page.includes('id="java-canvas"'));
      assert.ok(page.includes("java -jar target/geometry-lab-1.0.0.jar --gui"));
    }
    const algorithms =
      "src/main/java/com/nikolat24/geometry/algorithms/GeometryAlgorithms.java";
    const source = await fetchPath("/downloads/GeometryAlgorithms.java");
    assert.deepEqual(
      new Uint8Array(await source.arrayBuffer()),
      files[algorithms],
    );
    // Each @ValueSource string runs a separate test, including the empty string.
    let count = 0;
    for (const [path, bytes] of Object.entries(files)) {
      if (!path.startsWith("src/test/") || !path.endsWith(".java")) continue;
      const code = new TextDecoder().decode(bytes);
      const arrays = [
        ...code.matchAll(/@ValueSource\(strings\s*=\s*\{([^}]*)\}\)/g),
      ];
      assert.equal(
        arrays.length,
        (code.match(/@ParameterizedTest\b/g) ?? []).length,
        "Check the test source in " + path,
      );
      count += (code.match(/@Test\b/g) ?? []).length;
      for (const [, values] of arrays)
        count += JSON.parse("[" + values + "]").length;
    }
    assert.ok(
      new TextDecoder()
        .decode(files["README.md"])
        .includes(count + " JUnit tests"),
    );
    for (const prefix of ["", "/de"]) {
      for (const path of [
        "/",
        "/work/geometry-engine/",
        "/resume/",
        "/linkedin/",
        "/files/",
      ]) {
        const document = documents.get(prefix + path);
        assert.doesNotMatch(
          document,
          /geometry-record-fix|115a8de|constructor fix|Konstruktorkorrektur|3–4–5 triangle fail|Dreieck.{0,70}Absturz/i,
        );
        if (!["/", "/work/geometry-engine/", "/resume/"].includes(path))
          continue;
        const label = count + (prefix ? " JUnit-Tests" : " JUnit tests");
        assert.ok(
          document.includes(label),
          prefix + path + " should state " + label,
        );
      }
    }
  }
  if (name === "nikola-topalov-portfolio-source.zip") {
    assert.ok(!files["public/downloads/Nikola-Topalov-Resume-bg.pdf"]);
    assert.ok(!files["public/media/social-cover-bg.jpg"]);
    assert.ok(files[".github/workflows/ci.yml"]);
    assert.ok(
      !Object.keys(files).some((path) =>
        path.startsWith("src/keyframe/lab/reports/"),
      ),
    );
    for (const locale of ["en", "de"]) {
      const file = "media/resume-" + locale + ".svg";
      assert.deepEqual(
        files["public/" + file],
        new Uint8Array(await (await fetchPath("/" + file)).arrayBuffer()),
      );
    }
    assert.ok(!Object.keys(files).some((path) => path.endsWith(".patch")));
    for (const entry of [
      "SeatingPlan.cpp",
      "eventy-reservations-check.cpp",
      "mining-clustering-check.py",
      "mining-baseline.py",
    ]) {
      const file = await fetchPath("/downloads/" + entry);
      assert.deepEqual(
        files["public/downloads/" + entry],
        new Uint8Array(await file.arrayBuffer()),
        entry,
      );
    }
  }
  for (const file of required)
    assert.ok(files[file], name + " is missing " + file);
  const readme = "/source/" + name.replace(/\.zip$/, "-readme.txt");
  const preview = await fetchPath(readme);
  assert.equal(preview.status, 200, readme);
  assert.match(preview.headers.get("content-type"), /^text\/plain\b/, readme);
  assert.deepEqual(
    new Uint8Array(await preview.arrayBuffer()),
    files["README.md"],
    readme,
  );
  for (const prefix of ["", "/de"]) {
    const index = documents.get(prefix + "/files/");
    assert.ok(index.includes('href="' + readme + '"'), readme);
    assert.ok(index.includes('href="/downloads/' + name + '"'), name);
  }
  if (name === "paper-trail.zip") {
    for (const entry of [
      ".gitignore",
      ".env.example",
      "benchmark/evaluate.py",
      "benchmark/test_retrieval.py",
      "benchmark/results.json",
      "benchmark/examples.json",
      "benchmark/corpus.py",
      "benchmark/retrieval.py",
      "benchmark/check_examples.py",
      "benchmark/DATA.md",
      "benchmark/requirements.txt",
      "benchmark/README.md",
      "docs/guide.md",
      "docs/order-at-1000.svg",
      "package-lock.json",
      "scripts/paper-trail/demo.mjs",
      "src/evidence/reconcile.ts",
      "scripts/paper-trail/invoice.mjs",
      "docs/invoice-example.json",
      "invoice-benchmark/compare.mjs",
      "invoice-benchmark/summary.json",
      "tests/invoice-benchmark.test.mjs",
    ])
      assert.ok(files[entry], entry);
    assert.ok(!files[".env"] && !files["paper-trail.sqlite"]);
    assert.ok(
      !Object.keys(files).some(
        (path) => path.includes("benchmark/data/") || path.endsWith(".jsonl"),
      ),
    );
    const summary = JSON.parse(
      new TextDecoder().decode(files["benchmark/results.json"]),
    );
    const cases = JSON.parse(
      new TextDecoder().decode(files["benchmark/examples.json"]),
    );
    assert.equal(cases.length, 4);
    for (const prefix of ["", "/de"]) {
      const lang = prefix ? "de" : "en";
      const page = documents.get(prefix + "/work/paper-trail/");
      const part = page
        .slice(page.indexOf('<section id="contracts"'))
        .split("</section>")[0];
      assert.ok(part.includes(summary.test.toLocaleString(lang)));
      for (const result of [summary.bm25, summary.reranked]) {
        const pct = result.top1.toLocaleString(lang, {
          style: "percent",
          minimumFractionDigits: 2,
        });
        assert.ok(part.includes(pct), pct);
      }
      for (const [i, sample] of cases.entries()) {
        assert.ok(part.includes('for="award-' + i + '"'));
        for (const key of ["expected", "bm25", "reranked"]) {
          assert.ok(
            part.includes("/Published/OCDS/Record/" + sample[key].ocid),
          );
        }
      }
      const forecast = documents.get(prefix + "/work/data-mining/");
      for (let n = 5; n <= 50; n += 5) {
        assert.ok(forecast.includes('for="forecast-' + n + '"'));
        assert.ok(forecast.includes('id="forecast-' + n + '-ranking"'));
      }
    }
    const invoiceResults = await fetchPath("/source/invoice-results.json");
    assert.deepEqual(
      new Uint8Array(await invoiceResults.arrayBuffer()),
      files["invoice-benchmark/summary.json"],
    );
    for (const prefix of ["", "/de"]) {
      const article = documents.get(prefix + "/work/paper-trail/");
      assert.ok(article.includes('id="invoice-results"'));
      assert.ok(article.includes('href="/source/invoice-results.json"'));
      for (const row of JSON.parse(
        new TextDecoder().decode(files["invoice-benchmark/summary.json"]),
      ).filter((r) => r.dataset === "fresh"))
        assert.ok(article.includes(">" + row.exact + "/" + row.total + "<"));
    }
    const guide = await fetchPath("/source/paper-trail.md");
    assert.deepEqual(
      new Uint8Array(await guide.arrayBuffer()),
      files["README.md"],
    );
    const workflow = "/source/paper-trail-ci.yml";
    for (const prefix of ["", "/de"]) {
      const article = documents.get(prefix + "/work/paper-trail/");
      assert.ok(article.includes('href="' + workflow + '"'));
      assert.ok(article.includes('href="' + github + '/Paper-Trail"'));
      assert.ok(
        article.includes(
          prefix ? "Paper Trail auf GitHub" : "Paper Trail on GitHub",
        ),
      );
      assert.match(
        documents.get(prefix + "/files/"),
        /<script type="module" src="[^"]+\/files\.js"/,
      );
    }
    const linkedWorkflow = await fetchPath(workflow);
    assert.equal(linkedWorkflow.status, 200);
    assert.deepEqual(
      new Uint8Array(await linkedWorkflow.arrayBuffer()),
      files[".github/workflows/test.yml"],
    );
    const source = await fetchPath("/source/decision.ts");
    assert.equal(source.status, 200);
    assert.deepEqual(
      new Uint8Array(await source.arrayBuffer()),
      files["src/evidence/decision.ts"],
    );
    assert.ok(files["tests/evidence-comparison.test.mjs"]);
    assert.ok(files["src/evidence/comparison.ts"]);
    assert.ok(files["tests/evidence-decision.test.mjs"]);
    assert.ok(files["tests/evidence-decision-api.test.mjs"]);
    for (const [mask, verdict] of [
      [0, "review"],
      [7, "hold"],
      [15, "consistent"],
    ]) {
      const result = await fetchPath("/api/v1/evidence/decision?mask=" + mask);
      assert.equal(result.status, 200);
      assert.equal((await result.json()).verdict, verdict);
    }
  }
  if (name === "engineering-labs.zip") {
    for (const file of [
      "src/structures/model.ts",
      "tests/structures.test.mjs",
      "public/downloads/structures-reference.cpp",
    ])
      assert.ok(files[file], file);
  }
  if (name === "procurement-workbench.zip") {
    assert.equal(
      new TextDecoder().decode(files["InvoiceReview.java"]),
      javaSource,
    );
    for (const item of [
      "review-client.js",
      "whole-input.js",
      "src/whole-input.ts",
      "invoice-review.js",
      "src/review-client.ts",
      "tests/invoice-review.test.mjs",
    ])
      assert.ok(files[item], item);
    assert.ok(
      new TextDecoder()
        .decode(files["index.html"])
        .includes('id="client-review"'),
    );
  }
  assert.ok(
    !Object.keys(files).some(
      (s) =>
        s.startsWith(".git/") ||
        s.startsWith("node_modules/") ||
        s.split("/").includes("target") ||
        s.endsWith(".class") ||
        s.includes("hosting.json"),
    ),
  );
}
console.log(
  `Verified ${pages.length} pages, ${assets.size} internal destinations, ${fragments.length} fragment links, and ${sourceArchives.size} source archives.`,
);
console.log(
  `Transfer budgets: homepage ${(homeGzip / 1024).toFixed(1)} KiB gzip; Worker ${(gzipSync(bundle).length / 1024).toFixed(0)} KiB gzip.`,
);
