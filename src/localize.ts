import {
  localizedPath,
  makeTranslator,
  type Locale,
  type Phrase,
} from "./language.ts";

let locale: Locale = "en";
let translate = (text: string) => text;
export const translateText = (text: string) => translate(text);
export const localizeHref = (href: string) => localizedPath(href, locale);
const properties = [
  "aria-label",
  "aria-description",
  "aria-valuetext",
  "aria-roledescription",
  "title",
  "placeholder",
  "alt",
];
const protectedElements =
  "script,style,math,code,kbd,textarea,[translate=no],pre:not(#api-output)";
const saved = new WeakMap<Node, string>();

function localizeNode(node: Node) {
  const parent = node.parentElement;
  if (!parent || parent.closest(protectedElements)) return;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue;
    if (!text || text === saved.get(node)) return;
    if (parent.closest("#api-output") && /^[\s]*[\[{]/.test(text)) return;
    const translated = translateText(text);
    if (translated !== text) {
      saved.set(node, translated);
      node.nodeValue = translated;
    }
    return;
  }
  if (!(node instanceof Element) || node.matches(protectedElements)) return;
  for (const key of properties) {
    const value = node.getAttribute(key);
    if (value) {
      const result = translateText(value);
      if (result !== value) node.setAttribute(key, result);
    }
  }
  if (node instanceof HTMLAnchorElement && !node.hasAttribute("hreflang")) {
    const value = node.getAttribute("href") || "";
    const relative = value.startsWith(location.origin + "/")
      ? value.slice(location.origin.length)
      : value;
    const next = localizeHref(relative);
    if (next !== relative) node.setAttribute("href", next);
  }
}

// Static copy is already localized in the HTML. Load the larger vocabulary
// for interactive studies and commands alongside their first use.
let toolText: (() => Promise<Phrase[]>) | undefined;
let loading: Promise<void> | undefined;
export function prepareToolText() {
  if (!toolText) return;
  return (loading ??= toolText()
    .then((entries) => {
      translate = makeTranslator(entries, locale);
      toolText = undefined;
    })
    .finally(() => {
      loading = undefined;
    }));
}

export function installLocale(
  language: Locale,
  phrases: Phrase[],
  tools?: () => Promise<Phrase[]>,
) {
  toolText = tools;
  locale = language;
  translate = makeTranslator(phrases, language);
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type !== "childList") {
        localizeNode(change.target);
        continue;
      }
      for (const node of change.addedNodes) {
        if (!node.isConnected) continue;
        localizeNode(node);
        if (!(node instanceof Element) || node.closest(protectedElements))
          continue;
        const walk = document.createTreeWalker(
          node,
          NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
          {
            acceptNode: (item) =>
              item instanceof Element && item.matches(protectedElements)
                ? NodeFilter.FILTER_REJECT
                : NodeFilter.FILTER_ACCEPT,
          },
        );
        while (walk.nextNode()) localizeNode(walk.currentNode);
      }
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...properties, "href"],
  });
}
