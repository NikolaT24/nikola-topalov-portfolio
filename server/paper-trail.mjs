import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { decisionPanel } from "../scripts/decision-panel.mjs";
import { referencePanel } from "../scripts/reference-panel.mjs";
import { decisionCopy } from "../src/decision-copy.ts";
import { defaultDecisionMask } from "../src/evidence/decision.ts";
import { evidenceApi } from "./evidence.ts";

// Exact file mappings keep the browser surface independent of the working directory.
const assets = new Map([
  ["/base.css", ["../scripts/paper-trail/base.css", "text/css"]],
  ["/decision.css", ["../public/decision.css", "text/css"]],
  ["/reference.css", ["../public/reference.css", "text/css"]],
  [
    "/downloads/reference_check.py",
    ["../public/downloads/reference_check.py", "text/plain"],
  ],
  ["/source/decision.ts", ["../src/evidence/decision.ts", "text/plain"]],
]);
const javascript = "text/javascript";
for (const name of [
  "entries/decision",
  "entries/reference",
  "reference-check",
  "decision-copy",
  "decision-display",
  "dom",
]) {
  assets.set("/client/" + name + ".ts", ["../src/" + name + ".ts", javascript]);
}

function documentPage(language, mask) {
  const links = [
    ["en", "/", "English"],
    ["de", "/de/", "Deutsch"],
  ]
    .map(
      ([lang, path, label]) =>
        `<a data-decision-language href="${path}?evidence=${mask}" lang="${lang}" hreflang="${lang}"${lang === language ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join(" ");
  return `<!doctype html>
<html lang="${language}">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${decisionCopy[language].title} · Paper Trail</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="/decision.css"><link rel="stylesheet" href="/base.css">
  <script type="module" src="/client/entries/decision.ts"></script>
  <link rel="stylesheet" href="/reference.css">
  <script type="module" src="/client/entries/reference.ts"></script>
</head>
<body class="paper-trail"><main>
  <header class="masthead"><h1>Paper Trail</h1><nav aria-label="${language === "de" ? "Sprache" : "Language"}">${links}</nav></header>
  ${decisionPanel(language, mask)}
  ${referencePanel(language)}
</main></body></html>`;
}

export async function paperTrail(request) {
  const { pathname, searchParams } = new URL(request.url);
  if (pathname.startsWith("/api/")) return evidenceApi(request);

  const respond = (body, contentType, status = 200, headers = {}) =>
    new Response(request.method === "HEAD" ? null : body, {
      status,
      headers: {
        "content-type": contentType + "; charset=utf-8",
        "x-content-type-options": "nosniff",
        ...headers,
      },
    });
  const isDocument = pathname === "/" || pathname === "/de/";
  const asset = assets.get(pathname);
  if (!isDocument && !asset) return respond("Not found.", "text/plain", 404);
  if (request.method !== "GET" && request.method !== "HEAD")
    return respond("Method not allowed.", "text/plain", 405, {
      Allow: "GET, HEAD",
    });
  if (isDocument) {
    const selected = searchParams.getAll("evidence");
    if (
      selected.length > 1 ||
      (selected.length && !/^(?:[0-9]|1[0-5])$/.test(selected[0]))
    )
      return respond(
        "Choose an evidence mask between 0 and 15.",
        "text/plain",
        400,
      );
    const mask = selected.length ? Number(selected[0]) : defaultDecisionMask;
    return respond(
      documentPage(pathname === "/de/" ? "de" : "en", mask),
      "text/html",
    );
  }
  const [file, type] = asset;
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  // Native ES modules can retain their .ts URLs when served as JavaScript.
  return respond(
    type === javascript ? stripTypeScriptTypes(source) : source,
    type,
  );
}
