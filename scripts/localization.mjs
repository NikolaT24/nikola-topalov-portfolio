import { readFile } from "node:fs/promises";
import {
  makeTranslator,
  localizedPath,
  localizedReading,
  languageNames,
  menuLanguages,
  chooseLanguage,
} from "../src/language.ts";
import { escape, origin } from "./layout.mjs";

export const languages = menuLanguages;
export const areas = [
  "core",
  "shared",
  "home",
  "resume",
  "cases",
  "labs",
  "structures",
  "art",
  "paper-trail",
  "retry-study",
  "first-impression",
  "work-gallery",
  "files",
];
export const catalogs = Object.fromEntries(
  await Promise.all(
    areas.map(async (name) => [
      name,
      JSON.parse(
        await readFile(
          new URL("../i18n/" + name + ".json", import.meta.url),
          "utf8",
        ),
      ),
    ]),
  ),
);
export function pageAreas(path) {
  if (path === "/work/parallax/" || path === "/work/keyframe/")
    return ["core", "shared"];
  if (path === "/files/") return ["core", "shared", "files"];
  if (path === "/work/paper-trail/") return ["core", "shared", "paper-trail"];
  if (path === "/work/procurement-workbench/")
    return ["core", "shared", "art", "cases", "retry-study"];
  const page =
    path === "/"
      ? [
          "art",
          "cases",
          "structures",
          "labs",
          "home",
          "first-impression",
          "work-gallery",
        ]
      : path === "/resume/"
        ? ["home", "resume"]
        : path.startsWith("/work/")
          ? ["art", "cases"]
          : path.includes("/structures/")
            ? ["labs", "structures"]
            : path.startsWith("/engineering/")
              ? ["structures", "labs"]
              : [];
  return ["core", "shared", ...page];
}
export function phrases(names, language) {
  const col = language === "bg" ? 1 : 2;
  return names.flatMap((name) =>
    catalogs[name].map((entry) => [entry[0], entry[col]]),
  );
}
function alternatePath(path, language) {
  if (path === "/404.html")
    return language === "en" ? path : "/" + language + path;
  return localizedPath(path, language);
}
function picker(path, language) {
  const text = chooseLanguage[language];
  const code = language.toUpperCase();
  return `<details class="language-menu" translate="no"><summary aria-label="${code} — ${text}" title="${text}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg><span>${code}</span></summary><div class="language-options"><p>${text}</p>${menuLanguages.map((lang) => `<a href="${alternatePath(path, lang)}" hreflang="${lang}" lang="${lang}"${lang === language ? ' aria-current="true"' : ""}>${languageNames[lang]}</a>`).join("")}</div></details>`;
}

const voidNames = new Set(
  "area base br col embed hr img input link meta param source track wbr".split(
    " ",
  ),
);
const numericDisplays = new Set([
  "strong",
  "dd",
  "td",
  "th",
  "output",
  "text",
  "label",
]);
const textAttrs = new Set([
  "aria-label",
  "aria-description",
  "aria-valuetext",
  "aria-roledescription",
  "alt",
  "title",
  "placeholder",
]);
const entities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  ndash: "–",
  mdash: "—",
  times: "×",
  middot: "·",
  minus: "−",
  hellip: "…",
};
const decode = (s) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name) =>
    name.startsWith("#")
      ? String.fromCodePoint(
          name[1].toLowerCase() === "x"
            ? parseInt(name.slice(2), 16)
            : Number(name.slice(1)),
        )
      : (entities[name] ?? whole),
  );

// The inputs are our static renderers. Visit complete tags (including quoted '>')
// and text runs without reserializing SVG geometry, source snippets or MathML.
export function translateMarkup(html, language, translate) {
  const stack = [];
  return html.replace(
    /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-zA-Z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>|[^<]+|</g,
    (token) => {
      if (token.startsWith("<!")) return token;
      if (token.startsWith("</")) {
        stack.pop();
        return token;
      }
      if (!/^<[a-zA-Z]/.test(token)) {
        if (stack.at(-1)?.skip || !token.trim()) return token;
        const decoded = decode(token),
          translated = translate(decoded),
          result =
            translated === decoded && numericDisplays.has(stack.at(-1)?.name)
              ? localizedReading(decoded, language)
              : translated;
        return result === decoded ? token : escape(result);
      }
      const name = token
        .slice(1)
        .match(/^[\w:-]+/)[0]
        .toLowerCase();
      const skip =
        stack.at(-1)?.skip ||
        /^(?:math|script|style|textarea|code|kbd)$/.test(name) ||
        (name === "pre" && !token.includes('id="api-output"')) ||
        /\btranslate="no"/.test(token);
      if (!voidNames.has(name) && !token.endsWith("/>"))
        stack.push({ skip, name });
      if (skip) return token;
      return token.replace(/([\w:-]+)="([^"]*)"/g, (original, key, encoded) => {
        const value = decode(encoded);
        let result = value;
        if (textAttrs.has(key)) result = translate(value);
        if (key === "href" || key === "src")
          result = localizedPath(value, language);
        if (
          name === "meta" &&
          key === "content" &&
          /(?:name="description"|property="og:(?:title|description|image:alt)")/.test(
            token,
          )
        )
          result = translate(value);
        return result === value ? original : key + '="' + escape(result) + '"';
      });
    },
  );
}
export function localizedPage(markup, path, language) {
  if (!languages.includes(language)) language = "en";
  let html = markup;
  const href = (lang) => origin + alternatePath(path, lang);
  if (language !== "en") {
    const translate = makeTranslator(
      phrases(pageAreas(path), language),
      language,
    );
    html = translateMarkup(html, language, translate)
      .replace('<html lang="en">', '<html lang="' + language + '">')
      .replace(
        /(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g,
        "$1" + href(language),
      )
      .replace(
        '/media/social-cover.jpg"',
        "/media/social-cover-" + language + '.jpg"',
      )
      // Ordered module scripts fetch in parallel. Install translations first
      // and bind the page controls before DOMContentLoaded can fire.
      .replace(
        '<script type="module" src="/js/',
        `<script type="module" src="/js/locale/${language}/${entryKey(path)}.js"></script>$&`,
      )
      .replace(
        /(<script type="application\/ld\+json">)([^<]+)(<\/script>)/,
        (_, open, json, close) => {
          const schema = JSON.parse(json, (key, value) =>
            typeof value === "string" &&
            ["name", "description", "jobTitle", "knowsAbout"].includes(key)
              ? translate(value)
              : value,
          );
          schema.inLanguage = language;
          if (schema.mainEntity) {
            schema.mainEntity.url = href(language);
            schema.mainEntity.knowsAbout =
              schema.mainEntity.knowsAbout.map(translate);
          } else schema.url = href(language);
          return open + JSON.stringify(schema).replace(/</g, "\\u003c") + close;
        },
      );
  }
  const alternates =
    languages
      .map(
        (lang) =>
          `<link rel="alternate" hreflang="${lang}" href="${href(lang)}">`,
      )
      .join("") +
    `<link rel="alternate" hreflang="x-default" href="${href("en")}">`;
  const localeTags = { en: "en_GB", de: "de_DE" };
  html = html.replace(
    "</head>",
    alternates +
      `<meta property="og:locale" content="${localeTags[language]}">` +
      languages
        .filter((lang) => lang !== language)
        .map(
          (lang) =>
            `<meta property="og:locale:alternate" content="${localeTags[lang]}">`,
        )
        .join("") +
      "</head>",
  );
  return html.replace(
    '<div class="header-tools">',
    '<div class="header-tools">' + picker(path, language),
  );
}
export function entryKey(path) {
  if (path === "/work/parallax/") return "parallax";
  if (path === "/work/keyframe/") return "keyframe";
  if (path === "/work/paper-trail/") return "paper-trail";
  if (path === "/work/procurement-workbench/") return "procurement-workbench";
  if (path.startsWith("/work/")) return "case";
  if (path === "/") return "home";
  if (path === "/404.html") return "missing";
  return path.split("/").filter(Boolean).at(-1);
}
