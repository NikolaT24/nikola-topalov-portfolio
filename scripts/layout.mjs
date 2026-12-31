import { icon, mark } from "./icons.mjs";
import { email, github, linkedin, phone, phoneHref } from "../src/catalog.ts";
export const origin = process.env.SITE_ORIGIN || "https://nikolatopalov.com";
export const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// External sites such as GitHub refuse to render inside an embedded portfolio.
export const externalHref = (url) =>
  `href="${escape(url)}" target="_blank" rel="noopener noreferrer"`;
export const languageRows = [
  ["English", "C1"],
  ["German", "C1"],
  ["French", "B2"],
  ["Russian", "B1"],
  ["Spanish", "B1"],
  ["Bulgarian", "Native"],
]
  .map(
    ([language, level]) => `<div><dt>${language}</dt><dd>${level}</dd></div>`,
  )
  .join("");

export function nav(active = "Overview", path = "/") {
  const items = [
    ["Work", "Projects", "/#work"],
    ["Profile", "Experience", "/#profile"],
    ["Engineering", "Notebook", "/#notebook"],
    ["Contact", "Contact", "/#contact"],
  ];
  const links = items
    .map(
      ([name, label, href]) =>
        `<a href="${path === "/" ? href.slice(1) : href}" data-nav="${name}"${active === name ? ' aria-current="location"' : ""}>${label}</a>`,
    )
    .join("");
  return `<a class="skip" href="#main">Skip to content</a><header class="mast"><div class="wrap mast-inner">
    <a class="brand" href="/" aria-label="Nikola Topalov, home">${mark}<span>Topalov<span class="brand-period">.</span></span></a>
    <nav class="desktop-nav" aria-label="Primary">${links}</nav><div class="header-tools"><a class="nav-resume" href="/resume/">Résumé</a>
    <button class="command-trigger" data-open="palette" title="Search projects and commands" aria-keyshortcuts="Control+k Meta+k"><span class="sr">Open command palette</span>${icon("search", "mobile-search")}<span class="key-symbol">⌘ K</span></button>
    <details class="mobile-nav"><summary aria-label="Navigation menu">${icon("menu")}</summary><nav aria-label="Mobile">${links}<button data-open="palette">Command palette</button></nav></details></div>
    </div></header>`;
}
export function chapterNavigation(label, links) {
  return `<nav class="chapter-nav" aria-label="${label}"><div class="wrap">${links.map(([href, name, current]) => `<a href="${href}"${current ? ' aria-current="page"' : ""}>${name}</a>`).join("")}</div></nav>`;
}

export function footer() {
  return `<footer id="contact"><div class="wrap"><div class="contact-grid"><div><h2>Contact</h2><p class="contact-prompt">Have a role in mind? I’d be glad to walk you through a project or talk about your team.</p></div><div class="contact-info"><div class="contact-email"><a class="mail-link" href="mailto:${email}">${email}</a><button type="button" class="quiet copy-email" data-copy="${email}">${icon("copy")}<span>Copy email</span></button><span class="sr" data-copy-status role="status"></span></div><a class="phone-link" href="${phoneHref}">${phone}</a></div></div>
  <div class="colophon"><div class="foot-brand">${mark}<span>Nikola Topalov <span class="muted">· Sofia, Bulgaria</span></span></div>
  <nav aria-label="Professional links"><a ${externalHref(github)}>GitHub</a><a ${externalHref(linkedin)}>LinkedIn</a><a href="/resume/">Résumé</a><a href="/files/">Project files</a><button class="quiet" data-open="terminal">${icon("terminal")}Terminal</button></nav>
  </div></div></footer>`;
}
export function overlays() {
  return `<dialog id="palette" class="overlay palette" aria-labelledby="palette-title"><div class="dialog-top"><h2 id="palette-title">Command palette</h2><button class="x-button" aria-label="Close command palette" data-close>${icon("close")}</button></div><label class="palette-search">${icon("search")}<span class="sr">Search pages, projects, and actions</span><input id="palette-input" type="search" autocomplete="off" placeholder="Search pages, projects, actions…" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"></label><ul id="palette-list" role="listbox" aria-label="Commands"></ul><p class="empty-result" id="palette-feedback" role="status"></p><div class="dialog-hints"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div></dialog>
  <dialog id="terminal" class="overlay terminal" aria-labelledby="terminal-title"><div class="dialog-top"><h2 id="terminal-title">${icon("terminal")} Portfolio terminal</h2><button class="x-button" aria-label="Close terminal" data-close>${icon("close")}</button></div><div id="terminal-log" role="log" aria-label="Terminal output" aria-live="polite"></div><form id="terminal-form"><label for="terminal-input">nikola<span> ~ $</span></label><input id="terminal-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal command"><button type="submit">Run</button></form></dialog>`;
}
export function page({
  title,
  description,
  path = "/",
  active,
  body,
  type = "website",
  entry: customEntry,
  styles = [],
  shareImage = "/media/social-cover.jpg",
  shareAlt = "Nikola Topalov · Search and distributed systems",
}) {
  const canonical = new URL(path, origin).href;
  const entry =
    customEntry ??
    (path.startsWith("/work/")
      ? "entries/case"
      : {
          "/": "home",
          "/engineering/concurrency/": "entries/race",
          "/engineering/precision/": "entries/precision",
          "/engineering/structures/": "entries/structures",
        }[path] || "app");
  const routeStyles =
    path === "/"
      ? ["atlas"]
      : path.startsWith("/work/")
        ? ["case-results"]
        : path === "/engineering/structures/"
          ? ["structures"]
          : [];
  if (path === "/resume/") routeStyles.push("resume");
  if (path === "/work/procurement-workbench/") routeStyles.push("invoice");
  if (path !== "/") routeStyles.push("inside");
  routeStyles.push(...styles);
  const schema =
    path === "/"
      ? {
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name: "Nikola Topalov",
            jobTitle: "Software Engineering Student",
            knowsAbout: [
              "Information retrieval",
              "Distributed systems",
              "REST APIs",
              "Client applications",
              "C++ concurrency",
              "Computational geometry",
              "Data structures and algorithms",
            ],
            email,
            homeLocation: { "@type": "Place", name: "Sofia, Bulgaria" },
            sameAs: [github, linkedin],
            url: origin,
            image: origin + "/media/nikola-studio.webp",
          },
        }
      : {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          url: canonical,
          description,
        };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="theme-color" content="#0c0c14"><title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${canonical}"><meta property="og:type" content="${type}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${escape(new URL(shareImage, origin).href)}"><meta property="og:image:width" content="${path === "/accentmirror/" ? 1280 : 1200}"><meta property="og:image:height" content="${path === "/accentmirror/" ? 670 : 630}"><meta property="og:image:alt" content="${escape(shareAlt)}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>${path === "/" ? '<link rel="preload" href="/fonts/instrument-italic.woff2" as="font" type="font/woff2" crossorigin>' : ""}<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/engineering.css">${routeStyles.map((sheet) => `<link rel="stylesheet" href="/${sheet}.css">`).join("")}<link rel="stylesheet" href="/chromatic.css"><link rel="modulepreload" href="/js/localize.js">${entry.startsWith("entries/") ? '<link rel="modulepreload" href="/js/app.js">' : ""}<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script><script type="module" src="/js/${entry}.js"></script><noscript><link rel="stylesheet" href="/no-script.css"></noscript></head><body class="${path === "/" ? "folio-home" : "folio-interior"}">${nav(active, path)}${body}${footer()}${overlays()}</body></html>`;
}
