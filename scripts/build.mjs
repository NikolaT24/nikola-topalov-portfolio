import {
  readFile,
  readdir,
  mkdir,
  writeFile,
  rename,
  rm,
  access,
} from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { isUtf8 } from "node:buffer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { deflateSync, zipSync, unzipSync, strToU8 } from "fflate";
import { stationStyles } from "./atlas.mjs";
import { sky, foreground, horizon } from "./cover-curves.mjs";
import { parallaxPage } from "./parallax.mjs";
import { keyframePage } from "./keyframe.mjs";
import { accentMirrorPage } from "./accentmirror.mjs";
import { home } from "./home.mjs";
import { archiveReadmePath, filesPage } from "./file-index.mjs";
import { linkedinPage } from "./linkedin.mjs";
import { resumePage } from "./resume-page.mjs";
import { engineeringPages, labPaths } from "./engineering.mjs";
import { invoiceReview, requestConsole } from "./invoice-review.mjs";
import { casePage } from "./cases.mjs";
import { evidencePage, investigation } from "./evidence-page.mjs";
import { comparison } from "./comparison.mjs";
import { evidenceCutoffs, evidencePresets } from "../src/evidence/model.ts";
import {
  languages as queryLanguages,
  methods,
} from "../src/evidence/comparison.ts";
import { coverDescriptions, projectCover } from "./project-covers.mjs";
import { initialOrbit, orbitPaths } from "../src/orbits.ts";
import { torus } from "../src/figures.ts";
import { page, origin } from "./layout.mjs";
import { projects } from "../src/catalog.ts";

import {
  languages,
  areas,
  phrases,
  pageAreas,
  localizedPage,
  entryKey,
  translateMarkup,
} from "./localization.mjs";
import { localizedPath, makeTranslator } from "../src/language.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const buildDir = path.join(root, "dist");
await mkdir(path.join(buildDir, "server"), { recursive: true });
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".java": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".cpp": "text/plain; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
  ".patch": "text/x-diff; charset=utf-8",
};
const assets = {};
function asset(route, bytes, mime) {
  const data = Buffer.from(bytes);
  // Text compresses directly in the Worker source; binary assets remain byte-exact Base64.
  const textAsset = mime.includes("charset=utf-8") || mime === "image/svg+xml";
  const body =
    textAsset && isUtf8(data)
      ? { text: data.toString("utf8") }
      : { bytes: data.toString("base64") };
  assets[route] = {
    ...body,
    mime,
    etag:
      '"' + createHash("sha256").update(data).digest("hex").slice(0, 24) + '"',
  };
}
async function walk(dir, base = "") {
  const entries = await readdir(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    // A source download can be built from a working directory with local secrets.
    if (
      [
        ".git",
        ".openai",
        ".sites-runtime",
        "node_modules",
        "__pycache__",
        ".venv",
        ".DS_Store",
      ].includes(entry.name) ||
      (/^\.env(?:\.|$)/.test(entry.name) && entry.name !== ".env.example") ||
      /^\.dev\.vars(?:\.|$)/.test(entry.name) ||
      /\.(?:log|py[co])$/.test(entry.name)
    )
      continue;
    const rel = path.posix.join(base, entry.name),
      full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, rel)));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}
const from = (rel) => readFile(path.join(root, rel));
function compile(source) {
  return ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      rewriteRelativeImportExtensions: true,
      removeComments: true,
    },
  }).outputText;
}
// Keep retired editions out of both the public asset manifest and the source ZIP.
const publicFiles = (await walk(path.join(root, "public"))).filter(
  (name) => !/-bg\.(?:jpg|pdf)$/.test(name),
);
for (const file of publicFiles)
  asset(
    "/" + file,
    await from("public/" + file),
    types[path.extname(file)] || "application/octet-stream",
  );
asset(
  "/engineering.css",
  Buffer.concat([
    await from("public/engineering.css"),
    await from("public/edition.css"),
    await from("public/portrait.css"),
    await from("public/identity.css"),
    await from("public/contact-icons.css"),
    await from("public/language.css"),
    await from("public/editorial-motion.css"),
  ]),
  types[".css"],
);
delete assets["/edition.css"];
delete assets["/portrait.css"];
delete assets["/language.css"];
delete assets["/editorial-motion.css"];
delete assets["/identity.css"];
// The homepage loads its catalogue and chapter styles with its atlas sheet.
asset(
  "/atlas.css",
  Buffer.concat([
    ...(await Promise.all(
      [
        "atlas.css",
        "work-showcase.css",
        "chapters.css",
        "recruiter-cover.css",
        "home-languages.css",
        "about-reveal.css",
      ].map((file) => from("public/" + file)),
    )),
    Buffer.from(stationStyles()),
  ]),
  types[".css"],
);
delete assets["/work-showcase.css"];
delete assets["/chapters.css"];
delete assets["/recruiter-cover.css"];
delete assets["/home-languages.css"];
delete assets["/about-reveal.css"];
asset("/media/sky.svg", sky, types[".svg"]);
asset("/media/horizon.svg", horizon, types[".svg"]);
asset("/media/orbit.svg", foreground, types[".svg"]);
// Keep each experiment's styles on the data structures route.
asset(
  "/structures.css",
  Buffer.concat(
    await Promise.all(
      ["structures.css", "cycle-lab.css", "persistent-lab.css"].map((name) =>
        from("public/" + name),
      ),
    ),
  ),
  types[".css"],
);
delete assets["/cycle-lab.css"];
delete assets["/persistent-lab.css"];
const translatedLanguages = languages.filter((language) => language !== "en");
const coverIds = Object.keys(coverDescriptions);
for (const id of coverIds)
  asset("/media/prints/" + id + ".svg", projectCover(id), types[".svg"]);
for (const language of translatedLanguages) {
  const translate = makeTranslator(phrases(areas, language), language);
  for (const id of coverIds) {
    const input = "/media/prints/" + id + ".svg";
    asset(
      localizedPath(input, language),
      translateMarkup(assets[input].text, language, translate),
      types[".svg"],
    );
  }
}
// Below-the-fold plots are separate, lazy images. A first manipulation replaces the still with editable geometry.
const orbit = orbitPaths(initialOrbit);
for (const [name, viewBox, strokes] of [
  ["projection", "0 0 520 285", torus(2.1)],
  ["orbit-back", "0 0 560 440", orbit.back],
  ["orbit-front", "0 0 560 440", orbit.front],
])
  asset(
    "/media/plots/" + name + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${strokes}</svg>`,
    types[".svg"],
  );
const fonts = [
  [
    "inter-cyrillic",
    "@fontsource-variable/inter",
    "inter-cyrillic-wght-normal.woff2",
  ],
  [
    "plex-cyrillic",
    "@fontsource/ibm-plex-mono",
    "ibm-plex-mono-cyrillic-400-normal.woff2",
  ],
  ["inter", "@fontsource-variable/inter", "inter-latin-wght-normal.woff2"],
  [
    "instrument-italic",
    "@fontsource/instrument-serif",
    "instrument-serif-latin-400-italic.woff2",
  ],
  [
    "plex-mono",
    "@fontsource/ibm-plex-mono",
    "ibm-plex-mono-latin-400-normal.woff2",
  ],
];
for (const [alias, pkg, file] of fonts) {
  asset(
    "/fonts/" + alias + ".woff2",
    await from("node_modules/" + pkg + "/files/" + file),
    types[".woff2"],
  );
  asset(
    "/licenses/" + alias + ".txt",
    await from("node_modules/" + pkg + "/LICENSE"),
    types[".txt"],
  );
}
for (const file of await walk(path.join(root, "src"))) {
  if (file.endsWith(".ts") && !file.startsWith("evidence/"))
    asset(
      "/js/" + file.replace(/\.ts$/, ".js"),
      compile((await from("src/" + file)).toString()),
      types[".js"],
    );
}
for (const file of ["camera", "domain", "orbits", "strip"])
  asset(
    "/source/" + file + ".ts",
    await from("src/" + file + ".ts"),
    types[".txt"],
  );
for (const model of ["cycle", "persistent"]) {
  asset(
    "/source/" + model + ".ts",
    await from("src/structures/" + model + ".ts"),
    types[".txt"],
  );
}
asset(
  "/source/decision.ts",
  await from("src/evidence/decision.ts"),
  types[".txt"],
);
asset(
  "/source/structures.ts",
  await from("src/structures/model.ts"),
  types[".txt"],
);
asset(
  "/source/InvoiceReview.java",
  await from("public/downloads/InvoiceReview.java"),
  types[".java"],
);
asset(
  "/source/paper-trail.md",
  await from("scripts/paper-trail/standalone/README.md"),
  types[".txt"],
);
asset("/source/ci.yml", await from(".github/workflows/ci.yml"), types[".txt"]);
asset(
  "/source/citation-check.ts",
  await from("src/citation-check.ts"),
  types[".txt"],
);
asset(
  "/source/investigate.mjs",
  await from("scripts/paper-trail/llm.mjs"),
  types[".txt"],
);
asset("/parallax.css", await from("src/parallax/styles.css"), types[".css"]);
const pages = new Map([
  ["/work/parallax/", parallaxPage()],
  ["/", home()],
  ["/accentmirror/", accentMirrorPage()],
  ["/resume/", resumePage()],
  ["/work/paper-trail/", evidencePage()],
  ["/work/keyframe/", keyframePage()],
  ...engineeringPages(),
  ...projects.map((project) => [
    "/work/" + project.id + "/",
    casePage(project),
  ]),
]);
for (const language of translatedLanguages) {
  for (const name of areas) {
    asset(
      "/js/phrases/" + language + "/" + name + ".js",
      "export default " + JSON.stringify(phrases([name], language)),
      types[".js"],
    );
  }
  for (const path of [...pages.keys(), "/files/", "/404.html"]) {
    const groups = pageAreas(path);
    const imports = groups.map(
      (group, index) =>
        `import area${index} from '../../phrases/${language}/${group}.js';`,
    );
    const entries = groups.map((_, index) => "...area" + index);
    const initial = (_, index) =>
      path !== "/" ||
      !["art", "cases", "structures", "labs"].includes(groups[index]);
    // Keep dictionary precedence identical when the first tool is opened.
    // The browser reuses the already-loaded modules from the same release.
    if (path === "/") {
      asset(
        `/js/locale/${language}/home-tools.js`,
        imports.join("\n") + "\nexport default [" + entries.join(",") + "];",
        types[".js"],
      );
    }
    const tools =
      path === "/"
        ? ", async () => (await import('./home-tools.js')).default"
        : "";
    const start = [
      "import {installLocale} from '../../localize.js';",
      ...imports.filter(initial),
      `installLocale('${language}',[${entries.filter(initial).join(",")}]${tools});`,
    ].join("\n");
    asset(
      "/js/locale/" + language + "/" + entryKey(path) + ".js",
      start,
      types[".js"],
    );
  }
}
const clientHash = createHash("sha256");
for (const name of Object.keys(assets)
  .filter((name) => name.startsWith("/js/") || name.endsWith(".css"))
  .sort())
  clientHash.update(name + "=" + assets[name].etag + "\n");
const clientVersion = clientHash.digest("hex").slice(0, 16);
const geometryDirectory = "projects/geometry-engine";
const geometryFiles = [
  ".gitignore",
  "README.md",
  "docs/hulls.svg",
  "docs/canvas.png",
  "pom.xml",
  ...(await walk(path.join(root, geometryDirectory, "src"))).map(
    (file) => "src/" + file,
  ),
];
const geometryEntries = {};
for (const file of geometryFiles)
  geometryEntries[file] = await from(geometryDirectory + "/" + file);
asset(
  "/downloads/GeometryAlgorithms.java",
  geometryEntries[
    "src/main/java/com/nikolat24/geometry/algorithms/GeometryAlgorithms.java"
  ],
  types[".java"],
);
// The Java download and both text editions share one published test count.
// verify-build checks it independently against the tests in the packaged sources.
const geometryTestCount = geometryEntries["README.md"]
  .toString()
  .match(/\b(\d+) JUnit tests\b/)?.[1];
if (!geometryTestCount) throw Error("Missing Geometry Lab test count");
function documentAsset(route, markup) {
  if (route === "/resume/" || route === "/de/resume/") {
    markup = markup.replace(
      /\b\d+(?= JUnit(?: tests|-Tests)\b)/g,
      geometryTestCount,
    );
  }
  const versioned = markup.replace(
    /(src|href)="\/(js\/[a-z0-9/-]+\.js|[a-z][a-z-]*\.css)"/g,
    (_, attr, file) => attr + '="/client/' + clientVersion + "/" + file + '"',
  );
  const withCurrentPDF = versioned.replace(
    /href="(\/downloads\/[^"?]+\.pdf)(\?view=inline)?"/g,
    (_, file, preview) =>
      `href="${file}${preview ? "?view=inline&amp;" : "?"}v=${assets[file].etag.slice(1, 13)}"`,
  );
  const withCurrentImages = withCurrentPDF.replace(
    /\/media\/(?:resume-(?:en|de)\.svg|portrait-print-(?:460|820)\.webp|nikola-studio\.webp|social-cover(?:-de)?\.jpg|paper-trail-share\.png|prints\/(?:de\/)?[a-z-]+\.svg)(?=["\s])/g,
    (file) => `${file}?v=${assets[file].etag.slice(1, 13)}`,
  );
  // Drop indentation between block containers while preserving inline and code spacing.
  const compact = withCurrentImages.replace(
    />\n[ \t]*<(?=\/?(?:div|section|header|footer|nav|main|aside|article|figure|figcaption|fieldset|form|label|table|thead|tbody|tr|th|td|ul|ol|li|details|summary|dialog|h[1-6]|p)\b)/g,
    "><",
  );
  asset(route, compact, types[".html"]);
}
for (const [path, html] of pages)
  for (const language of languages)
    documentAsset(
      localizedPath(path, language),
      localizedPage(
        path === "/work/paper-trail/" && language !== "en"
          ? evidencePage(language)
          : path === "/work/parallax/" && language !== "en"
            ? parallaxPage(language)
            : path === "/work/keyframe/" && language !== "en"
              ? keyframePage(language)
              : path === "/accentmirror/" && language !== "en"
                ? accentMirrorPage(language)
                : path === "/resume/" && language !== "en"
                  ? resumePage(language)
                  : html,
        path,
        language,
      ),
    );
for (const language of languages) {
  documentAsset(localizedPath("/linkedin/", language), linkedinPage(language));
  documentAsset(
    localizedPath("/files/", language),
    localizedPage(filesPage(language), "/files/", language),
  );
}
const missingPage = page({
  title: "Page not found — Nikola Topalov",
  description: "Return to Nikola Topalov’s project index.",
  active: "",
  path: "/404.html",
  body: '<main id="main" class="wrap case-section"><p class="eyebrow"><span></span>HTTP 404</p><h1>Page not found.</h1><p class="section-copy">The address does not match a page in the portfolio.</p><div class="actions"><a class="button primary" href="/#work">Explore projects</a></div></main>',
});
for (const language of languages) {
  const path = (language === "en" ? "" : "/" + language) + "/404.html";
  documentAsset(path, localizedPage(missingPage, "/404.html", language));
}
asset(
  "/robots.txt",
  "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n",
  types[".txt"],
);
asset(
  "/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [
      "/",
      "/resume/",
      "/files/",
      "/work/paper-trail/",
      "/work/parallax/",
      "/work/keyframe/",
      "/accentmirror/",
      ...projects.map((p) => "/work/" + p.id + "/"),
      ...labPaths,
    ]
      .flatMap((p) =>
        languages.map(
          (lang) =>
            "<url><loc>" + origin + localizedPath(p, lang) + "</loc></url>",
        ),
      )
      .join("") +
    "</urlset>",
  types[".xml"],
);

// The scope notice travels with the license, even in a standalone project.
const rights = {
  LICENSE: await from("LICENSE"),
  NOTICE: await from("NOTICE"),
};
asset("/licenses/code.txt", rights.LICENSE, types[".txt"]);
asset("/licenses/notice.txt", rights.NOTICE, types[".txt"]);
// ZIP timestamps are fixed so an identical checkout produces identical downloadable sources and ETags.
async function packed(files, extra = {}, storeVerbatim = new Set()) {
  const entries = { ...rights };
  for (const file of files) {
    const bytes = new Uint8Array(await from(file));
    entries[file] = storeVerbatim.has(file) ? [bytes, { level: 0 }] : bytes;
  }
  for (const [name, value] of Object.entries(extra))
    entries[name] = typeof value === "string" ? strToU8(value) : value;
  return zipSync(entries, {
    level: 9,
    mtime: new Date("2024-01-02T12:00:00Z"),
  });
}
const parallaxEntries = {};
for (const name of await walk(path.join(root, "src/parallax"))) {
  if (!name.startsWith("dist/"))
    parallaxEntries[name] = await from("src/parallax/" + name);
}
asset(
  "/downloads/parallax.zip",
  await packed([], parallaxEntries),
  types[".zip"],
);
const rotationFiles = [
  "model.ts",
  "model.test.mjs",
  "cli.mjs",
  "cli.test.mjs",
  "README.md",
  "keyframe.svg",
  "lab/README.md",
  "lab/.dockerignore",
  "lab/Dockerfile",
  "lab/observed.json",
  "lab/deployment.yaml",
  "lab/probe.mjs",
  "lab/probe.test.mjs",
  "lab/run.sh",
];
const rotationEntries = {};
for (const name of rotationFiles)
  rotationEntries[name] = await from("src/keyframe/" + name);
asset(
  "/downloads/keyframe.zip",
  await packed([], rotationEntries),
  types[".zip"],
);

// Both source archives and the case study use the same unmodified Swing capture.
const canvasPath = "docs/canvas.png";
const canvas = geometryEntries[canvasPath];
const javaZip = Buffer.from(
  await packed([], {
    ...geometryEntries,
    [canvasPath]: [canvas, { level: 0 }],
  }),
);
const javaRoute = "/downloads/geometry-engine.zip";
asset(javaRoute, javaZip, types[".zip"]);
const canvasOffset = javaZip.indexOf(canvas);
if (canvasOffset < 0)
  throw Error("Missing geometry canvas in the Java download");
assets["/media/geometry-canvas.png"] = {
  mime: types[".png"],
  etag:
    '"' + createHash("sha256").update(canvas).digest("hex").slice(0, 24) + '"',
  parts: [
    {
      route: javaRoute,
      start: canvasOffset,
      end: canvasOffset + canvas.length,
    },
  ],
};

const projectTestWorkflow =
  "name: Run project tests\non: [push, pull_request]\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: '24'\n      - run: npm test\n";
asset(
  "/downloads/lost-reply.zip",
  await packed(
    [
      "src/retry.ts",
      "scripts/lost-reply/sqlite.mjs",
      "scripts/lost-reply/cli.mjs",
      "tests/retry.test.mjs",
      "tests/retry-sqlite.test.mjs",
    ],
    {
      "README.md": await from("scripts/lost-reply/README.md"),
      "package.json": JSON.stringify(
        {
          name: "lost-reply",
          private: true,
          type: "module",
          engines: { node: ">=24.3.0" },
          scripts: {
            test: "node --test tests/*.test.mjs",
            start: "node scripts/lost-reply/cli.mjs",
          },
        },
        null,
        2,
      ),
      ".github/workflows/test.yml": projectTestWorkflow,
    },
  ),
  types[".zip"],
);
const evidenceFiles = [
  "src/citation-check.ts",
  "public/reference.css",
  "public/downloads/reference_check.py",
  "tests/native/test_reference_check.py",
  "scripts/reference-panel.mjs",
  "src/reference-check.ts",
  "src/entries/reference.ts",
  "public/decision.css",
  "server/paper-trail.mjs",
  "scripts/decision-panel.mjs",
  "src/entries/decision.ts",
  "src/decision-copy.ts",
  "src/decision-display.ts",
  "src/dom.ts",
  "src/evidence/decision.ts",
  "scripts/http-server.mjs",
  "src/evidence/model.ts",
  "src/evidence/evaluation.ts",
  "src/evidence/comparison.ts",
  "server/evidence.ts",
  "scripts/paper-trail/base.css",
  "scripts/paper-trail/cli.mjs",
  "scripts/paper-trail/demo.mjs",
  "scripts/paper-trail/index.mjs",
  "scripts/paper-trail/llm.mjs",
  "scripts/paper-trail/serve.mjs",
  ...(await walk(path.join(root, "tests")))
    .filter((name) =>
      /^evidence-(model|evaluation|comparison|decision|decision-api|api|sqlite|llm|web|tools|reference)\.test\.mjs$/.test(
        name,
      ),
    )
    .map((name) => "tests/" + name),
];
// The standalone GitHub project shares its application and tests with this site.
// Only ship the listed package files, never local configuration or databases.
const paperTrailSupport = {};
for (const name of [
  ".editorconfig",
  ".env.example",
  ".gitattributes",
  ".github/workflows/test.yml",
  ".github/workflows/retrieval.yml",
  "benchmark/DATA.md",
  "benchmark/README.md",
  "benchmark/check_examples.py",
  "benchmark/corpus.py",
  "benchmark/evaluate.py",
  "benchmark/examples.json",
  "benchmark/requirements.txt",
  "benchmark/results.json",
  "benchmark/retrieval.py",
  "benchmark/test_corpus.py",
  "benchmark/test_retrieval.py",
  ".gitignore",
  ".nvmrc",
  "README.md",
  "docs/guide.md",
  "docs/order-at-1000.svg",
  "package-lock.json",
  "package.json",
]) {
  paperTrailSupport[name] = await from(
    "scripts/paper-trail/standalone/" + name,
  );
}
asset(
  "/source/paper-trail-ci.yml",
  paperTrailSupport[".github/workflows/test.yml"],
  types[".txt"],
);
asset(
  "/downloads/paper-trail.zip",
  await packed(evidenceFiles, paperTrailSupport),
  types[".zip"],
);
const apiFiles = [
  "server/workbench.ts",
  "src/api-client.ts",
  "src/invoice-review.ts",
  "src/review-client.ts",
  "src/whole-input.ts",
  "src/localize.ts",
  "src/language.ts",
  "src/dom.ts",
  "tests/workbench.test.mjs",
  "tests/invoice-review.test.mjs",
];
const workbenchServer = await from("scripts/standalone.mjs");
const standalone = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Procurement Workbench</title><link rel="stylesheet" href="/site.css"><main class="wrap portable-workbench"><h1>Procurement Workbench</h1>${invoiceReview()}<section class="case-section" id="demo"><h2>Request console</h2><div class="demo-layout">${requestConsole()}</div></section></main><script type="module" src="/boot.js"></script></html>`;
asset(
  "/downloads/procurement-workbench.zip",
  await packed(apiFiles, {
    "InvoiceReview.java": await from("public/downloads/InvoiceReview.java"),
    "README.md":
      "# Procurement Workbench\n\nRequires Node.js 24. From this directory run `node serve.mjs` and open http://127.0.0.1:4174/. Run `node --test tests/*.test.mjs` to verify the API and invoice review. No package installation is required. Review the sample invoice, compare field differences and line totals, copy a handoff note, or replay the submitted data in the request console. The sample order is fictional. The server is stateless and uses integer cents.\n\nFor the offline desktop inspector, run `java InvoiceReview.java` with a JDK version 17 or newer. The Swing application opens the same sample comparison and can filter the table to differences.\n\nGET /api/v1/orders/PO-1042 reads the order. POST /api/v1/reconcile accepts orderId, sku, quantity, unitCents and currency. Responses distinguish 200 (match), 409 (difference), 404 (missing order), and 422 (invalid fields).\n",
    "serve.mjs": workbenchServer,
    "http-server.mjs": await from("scripts/http-server.mjs"),
    "index.html": standalone,
    "site.css": Buffer.concat([
      await from("public/site.css"),
      await from("public/invoice.css"),
    ])
      .toString()
      .replace(/@font-face\s*\{[^}]*\}\s*/g, ""),
    "api-client.js": assets["/js/api-client.js"].text,
    "dom.js": assets["/js/dom.js"].text,
    "localize.js": assets["/js/localize.js"].text,
    "language.js": assets["/js/language.js"].text,
    "invoice-review.js": assets["/js/invoice-review.js"].text,
    "review-client.js": assets["/js/review-client.js"].text,
    "whole-input.js": assets["/js/whole-input.js"].text,
    "boot.js":
      "import {mountApiClient} from './api-client.js'; mountApiClient();",
  }),
  types[".zip"],
);
asset(
  "/downloads/engineering-labs.zip",
  await packed(
    [
      "src/engineering/concurrency.ts",
      "src/engineering/precision.ts",
      "scripts/run-labs.mjs",
      "tests/engineering.test.mjs",
      "tests/structures.test.mjs",
      "tests/cycle.test.mjs",
      "tests/persistent.test.mjs",
      "src/structures/cycle.ts",
      "src/structures/persistent.ts",
      "src/structures/model.ts",
      "src/structures/notation.ts",
      "src/structures/run.ts",
      "src/structures/views.ts",
      "public/downloads/structures-reference.cpp",
      "scripts/verify-native.mjs",
      "public/downloads/seat-race.cpp",
    ],
    { "README.md": await from("scripts/engineering-labs.md") },
  ),
  types[".zip"],
);
const sourceFiles = [
  ...publicFiles
    .filter((name) => !name.endsWith(".patch"))
    .map((name) => "public/" + name),
  ...geometryFiles.map((file) => geometryDirectory + "/" + file),
  "README.md",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "playwright.config.mjs",
  ".gitignore",
];
for (const dir of [
  "src",
  "server",
  "scripts",
  "i18n",
  "tests",
  "e2e",
  ".github",
])
  sourceFiles.push(
    ...(await walk(path.join(root, dir))).map((file) => dir + "/" + file),
  );
// Reuse media and untransformed voice modules in the source ZIP. The Worker
// already holds their exact bytes. Offsets and ETag describe the complete ZIP.
const sharedFiles = sourceFiles.filter((file) =>
  /^public\/(?:voice\/.*\.(?:mp3|bin|mjs)|accentmirror\.css|media\/.*\.(?:jpg|webp|png)|fonts\/.*\.woff2|downloads\/.*\.pdf)$/.test(
    file,
  ),
);
const canvasSource = geometryDirectory + "/" + canvasPath;
const portfolioZip = Buffer.from(
  await packed(sourceFiles, {}, new Set([...sharedFiles, canvasSource])),
);
const offsets = sharedFiles
  .map((file) => {
    const route = file.slice("public".length);
    const item = assets[route];
    const bytes =
      item.text === undefined
        ? Buffer.from(item.bytes, "base64")
        : Buffer.from(item.text);
    const offset = portfolioZip.indexOf(bytes);
    if (offset < 0) throw Error("Missing stored ZIP entry: " + file);
    return { route, offset, length: bytes.length };
  })
  .sort((a, b) => a.offset - b.offset);
// A project file compressed with the same settings has identical payloads
// in both ZIPs, even though its path and local header differ. Keep one copy.
// Match bytes directly so a compressor change falls back to literal storage.
const archives = Object.entries(assets)
  .filter(([route, asset]) => route.endsWith(".zip") && asset.bytes)
  .map(([route, asset]) => [route, Buffer.from(asset.bytes, "base64")]);
for (const file of sourceFiles) {
  if (sharedFiles.includes(file)) continue;
  const compressed =
    file === canvasSource
      ? canvas
      : Buffer.from(deflateSync(await from(file), { level: 9 }));
  const length = compressed.length;
  if (length < 500) continue;
  for (const [route, archive] of archives) {
    const start = archive.indexOf(compressed);
    if (start < 0) continue;
    const offset = portfolioZip.indexOf(compressed);
    if (
      offset >= 0 &&
      !offsets.some(
        (entry) =>
          entry.offset < offset + length &&
          offset < entry.offset + entry.length,
      )
    ) {
      offsets.push({ route, start, offset, length });
    }
    break;
  }
}
offsets.sort((a, b) => a.offset - b.offset);
let position = 0;
const parts = [];
for (const { route, offset, length, start } of offsets) {
  if (offset < position) throw Error("Overlapping ZIP entries: " + route);
  parts.push(
    { bytes: portfolioZip.subarray(position, offset).toString("base64") },
    start === undefined ? { route } : { route, start, end: start + length },
  );
  position = offset + length;
}
parts.push({ bytes: portfolioZip.subarray(position).toString("base64") });
assets["/downloads/nikola-topalov-portfolio-source.zip"] = {
  parts,
  mime: types[".zip"],
  etag:
    '"' +
    createHash("sha256").update(portfolioZip).digest("hex").slice(0, 24) +
    '"',
};
// Publish the README from each finished archive, including generated standalone projects.
for (const [route, packedFile] of Object.entries(assets)) {
  if (!route.startsWith("/downloads/") || !route.endsWith(".zip")) continue;
  const bytes = packedFile.bytes
    ? Buffer.from(packedFile.bytes, "base64")
    : portfolioZip;
  const readme = unzipSync(bytes, {
    filter: (file) => file.name === "README.md",
  })["README.md"];
  if (!readme) throw new Error("Missing archive README: " + route);
  asset(archiveReadmePath(path.basename(route)), readme, types[".txt"]);
}
const api = await workerModule("server/workbench.ts", {
  "../src/whole-input.ts": await workerModule("src/whole-input.ts"),
});
const serve = compile((await from("server/static.ts")).toString());
const replay = compile((await from("server/replays.ts")).toString());
// A replay has a finite set of public questions. Prepare the localized sections
// once, so a shared link shows the right finding before any scripts load.
const examples = {};
const paperPath = "/work/paper-trail/";
for (const language of languages) {
  const table = (examples[localizedPath(paperPath, language)] = {});
  const translate = makeTranslator(
    phrases(pageAreas(paperPath), language),
    language,
  );
  const localize = (markup) =>
    language === "en" ? markup : translateMarkup(markup, language, translate);
  for (const preset of evidencePresets) {
    for (const stage of Object.keys(evidenceCutoffs)) {
      const runs = {};
      table[preset.id + "-" + stage] = {
        comparison: localize(comparison(preset.id, stage)),
        runs,
      };
      for (const queryLanguage of queryLanguages) {
        for (const mode of methods) {
          for (const withheld of stage === "after" ? [false, true] : [false]) {
            const parts = investigation(
              language,
              preset,
              stage,
              mode,
              queryLanguage,
              withheld,
            );
            const id =
              queryLanguage + "-" + mode + (withheld ? "-withheld" : "");
            runs[id] = Object.fromEntries(
              Object.entries(parts).map(([name, markup]) => [
                name,
                localize(markup),
              ]),
            );
          }
        }
      }
    }
  }
}
// Keep each server module's exports and private names in its own scope. Resolve
// the small, known dependency graph at build time for the single-file Worker.
async function workerModule(filename, imports = {}) {
  const code = ts
    .transpileModule((await from(filename)).toString(), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        removeComments: true,
      },
    })
    .outputText.replace(/\brequire\("([^"]+)"\)/g, (_, specifier) => {
      if (!Object.hasOwn(imports, specifier))
        throw Error("Unbundled import in " + filename + ": " + specifier);
      return imports[specifier];
    });
  return "(() => { const exports = {};\n" + code + "\nreturn exports; })()";
}
const retrieval = await workerModule("src/evidence/model.ts");
const evaluation = await workerModule("src/evidence/evaluation.ts", {
  "./model.ts": "retrieval",
});
const decision = await workerModule("src/evidence/decision.ts", {
  "./model.ts": "retrieval",
});
const decisionCopy = await workerModule("src/decision-copy.ts");
const decisionDisplay = await workerModule("src/decision-display.ts", {
  "./decision-copy.ts": "decisionCopy",
});
const decisionRenderer = await workerModule("scripts/decision-panel.mjs", {
  "../src/decision-copy.ts": "decisionCopy",
  "../src/decision-display.ts": "decisionDisplay",
  "../src/evidence/decision.ts": "decision",
});
const evidenceService = await workerModule("server/evidence.ts", {
  "../src/evidence/model.ts": "retrieval",
  "../src/evidence/evaluation.ts": "evaluation",
  "../src/evidence/decision.ts": "decision",
});
const worker = `const { api } = ${api};
${serve}
${replay}
const retrieval = ${retrieval};
const evaluation = ${evaluation};
const decision = ${decision};
const decisionCopy = ${decisionCopy};
const decisionDisplay = ${decisionDisplay};
const decisionRenderer = ${decisionRenderer};
const evidenceService = ${evidenceService};
const examples = ${JSON.stringify(examples)};
const assets = ${JSON.stringify(assets)};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.startsWith('/api/v1/evidence/')) return evidenceService.evidenceApi(request);
    if (path.startsWith('/api/')) return api(request);
    const reading = request.method === 'GET' || request.method === 'HEAD';
    let variant = url.searchParams.has('evidence') && reading
      ? await decisionRenderer.sharedDecisionAsset(url, assets)
      : undefined;
    if (reading && url.searchParams.has('compare') && Object.hasOwn(examples, path))
      variant = await replayPage(url, variant ?? assets[path], examples[path]);
    return serveAsset(request, assets, assets['/404.html'], ${JSON.stringify(clientVersion)}, variant);
  }
};
`;
// Keep the previous complete artifact readable while a watcher or another build is running.
async function atomicOutput(file, data) {
  const temporary = file + ".new-" + randomUUID();
  try {
    await writeFile(temporary, data);
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
await atomicOutput(path.join(buildDir, "server/index.js"), worker);
try {
  await access(path.join(root, ".openai/hosting.json"));
  await mkdir(path.join(buildDir, ".openai"), { recursive: true });
  await atomicOutput(
    path.join(buildDir, ".openai/hosting.json"),
    await from(".openai/hosting.json"),
  );
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  await rm(path.join(buildDir, ".openai/hosting.json"), { force: true });
}
console.log(
  `Built ${(pages.size + 2) * languages.length} pages, ${Object.keys(assets).length} routes, one stateless worker (${(Buffer.byteLength(worker) / 1024 / 1024).toFixed(2)} MiB).`,
);
