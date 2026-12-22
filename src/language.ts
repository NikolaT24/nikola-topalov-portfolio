export type Locale = "en" | "bg" | "de";
export type Phrase = readonly [string | { pattern: string }, string];
export const languageNames = { en: "English", de: "Deutsch" } as const;
export const menuLanguages = Object.keys(
  languageNames,
) as (keyof typeof languageNames)[];
export const chooseLanguage = {
  en: "Choose a language",
  de: "Sprache wählen",
};

/** Read the document language in the browser; the shared source templates render in English. */
export function readingLanguage(): Locale {
  const language =
    typeof document === "undefined" ? "en" : document.documentElement.lang;
  return language === "de" ? language : "en";
}

const separators = Object.fromEntries(
  (["bg", "de"] as const).map((lang) => {
    const parts = new Intl.NumberFormat(lang).formatToParts(12345.6);
    return [
      lang,
      {
        group: parts.find((part) => part.type === "group")!.value,
        decimal: parts.find((part) => part.type === "decimal")!.value,
      },
    ];
  }),
);

/** Localize a displayed reading while preserving every original digit and its precision. */
export function localizedReading(value: string, language: Locale): string {
  if (language === "en" || !/[.,]/.test(value)) return value;
  return value.replace(
    /^(\s*[+−-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?((?:[eE][+-]?\d+)?(?:\s?(?:µs|ms|×|%))?\s*)$/u,
    (
      _,
      prefix: string,
      integer: string,
      fraction: string | undefined,
      unit: string,
    ) => {
      const { group, decimal } = separators[language];
      return (
        prefix +
        integer.replaceAll(",", group) +
        (fraction ? decimal + fraction : "") +
        unit
      );
    },
  );
}

/** Keep assets, developer APIs and external URLs independent of the reading language. */
export function localizedPath(value: string, locale: Locale): string {
  if (locale !== "de" || !value.startsWith("/") || value.startsWith("//"))
    return value;
  const boundary = value.search(/[?#]/);
  const path = boundary < 0 ? value : value.slice(0, boundary);
  const suffix = value.slice(path.length);
  if (path === "/media/resume-en.svg") return "/media/resume-de.svg" + suffix;
  if (path === "/downloads/Nikola-Topalov-Resume.pdf")
    return path.replace(".pdf", "-" + locale + ".pdf") + suffix;
  if (
    path.startsWith("/media/prints/") &&
    !/^\/media\/prints\/(?:de|bg)\//.test(path)
  )
    return (
      path.replace("/media/prints/", "/media/prints/" + locale + "/") + suffix
    );
  if (
    path === "/" ||
    /^\/(?:(?:resume|linkedin|files|accentmirror)(?:\/|$)|work\/|engineering\/)/.test(
      path,
    )
  )
    return "/" + locale + path + suffix;
  return value;
}

/** One matching policy for pre-rendered documents and subsequently rendered interactive results. */
export function makeTranslator(
  entries: readonly Phrase[],
  language: Locale = "en",
) {
  const numberLocale = language === "bg" ? "bg-BG" : "de-DE";
  const euro = (places: number) =>
    new Intl.NumberFormat(numberLocale, {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: places,
      maximumFractionDigits: places,
    });
  const decimalEuro = euro(2),
    wholeEuro = euro(0);
  function localizeEuros(text: string): string {
    if (language === "en" || !text.includes("€")) return text;
    return text.replace(
      /(?<![\p{L}\d_])€(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?(?![\d\p{L}]|[.,]\d)/gu,
      (_, integer: string, fraction: string | undefined) => {
        const amount = Number(integer.replaceAll(",", "") + (fraction ?? ""));
        return (fraction ? decimalEuro : wholeEuro).format(amount);
      },
    );
  }
  const exact = new Map<string, string>();
  const rules: [RegExp, string][] = [];
  for (const [source, target] of entries) {
    if (typeof source === "string")
      exact.set(source.replace(/\s+/gu, " ").trim(), target);
    else rules.push([new RegExp(source.pattern, "u"), target]);
  }
  function lookup(text: string): string | undefined {
    const fixed = exact.get(text);
    if (fixed !== undefined) return fixed;
    for (const [rule, replacement] of rules)
      if (rule.test(text)) return text.replace(rule, replacement);
    return undefined;
  }
  function translate(value: string): string {
    if (!value.trim() || /^[\s]*[\[{]/.test(value)) return value;
    if (!/[A-Za-z]/.test(value)) return localizeEuros(value);
    const trimmed = value.trim(),
      key = trimmed.replace(/\s+/gu, " ");
    let result = lookup(key);
    if (result === undefined && /[.!?]\s/.test(key)) {
      const parts = key.split(/(?<=[.!?])\s+/);
      const translated = parts.map((part) => lookup(part) ?? part);
      if (translated.some((part, i) => part !== parts[i]))
        result = translated.join(" ");
    }
    if (result === undefined || result === key) return localizeEuros(value);
    const start = value.indexOf(trimmed);
    return (
      value.slice(0, start) +
      localizeEuros(result) +
      value.slice(start + trimmed.length)
    );
  }
  return translate;
}
