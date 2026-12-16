import {
  analyzeDecision,
  defaultDecisionMask,
  decisionSources,
} from "../src/evidence/decision.ts";
import {
  decisionCopy,
  decisionLanguage,
  formats,
} from "../src/decision-copy.ts";
import {
  html,
  money,
  localDate,
  decisionResult,
  decisionPaths,
} from "../src/decision-display.ts";

const share = {
  en: "Link to this finding",
  de: "Link zu diesem Ergebnis",
};
const localeOf = { en: "en-GB", de: "de-DE" };
export function decisionHeaderLink(language) {
  return `<a class="decision-jump" href="#decision">${decisionCopy[decisionLanguage(language)].link}</a>`;
}
function mapView(result, lang) {
  const c = decisionCopy[lang];
  const gray = [0, 1, 3, 2];
  const bits = (n) => [n & 1, (n >> 1) & 1].join("");
  const names = (ids) => ids.map((id) => id.id).join(" + ") || c.noSources;
  return `<details class="decision-map"><summary>${c.map}</summary><p>${c.mapDesc}</p>
    <table><caption>${c.commercial} × ${c.physical}</caption><thead><tr><th scope="col">${c.commercial}</th>${gray.map((n) => `<th scope="col" title="${html(names(decisionSources.slice(2).filter((s) => s.bit & (n << 2))))}">${bits(n)}</th>`).join("")}</tr></thead><tbody>${gray
      .map(
        (x) =>
          `<tr><th scope="row" title="${html(names(decisionSources.slice(0, 2).filter((s) => s.bit & x)))}">${bits(x)}</th>${gray
            .map((y) => {
              const mask = x | (y << 2),
                state = result.states[mask],
                label =
                  names(decisionSources.filter((s) => mask & s.bit)) +
                  " · " +
                  c.states[state];
              return `<td><button type="button" data-mask="${mask}" data-state="${state}" aria-label="${c.signs[state]} ${html(label)}" aria-pressed="${mask === result.mask}" title="${html(label)}">${c.signs[state]}</button></td>`;
            })
            .join("")}</tr>`,
      )
      .join("")}</tbody></table>
    <p class="decision-map-key">${Object.keys(c.states)
      .map((s) => `<span><b>${c.signs[s]}</b> ${c.states[s]}</span>`)
      .join("")}</p></details>`;
}
export function decisionPanel(language, mask = defaultDecisionMask) {
  const lang = decisionLanguage(language),
    c = decisionCopy[lang],
    locale = localeOf[lang];
  const initial = analyzeDecision(mask);
  const gross = analyzeDecision(15);
  const amounts = [
    gross.orderMinor,
    gross.grossInvoiceMinor,
    null,
    -gross.creditMinor,
  ];
  const sources = decisionSources
    .map(
      (s, i) => `<li id="decision-record-${s.id}" tabindex="-1">
    <label class="decision-file"><input type="checkbox" data-bit="${s.bit}" ${initial.mask & s.bit ? "checked" : ""} disabled>
    <span><strong>${c.document[i]}</strong><small><bdi>${s.id}</bdi> · ${c.source[i]}</small></span>${amounts[i] === null ? "" : `<span class="decision-sum" data-minor="${amounts[i]}" translate="no" lang="${locale}">${html(money(amounts[i], locale))}</span>`}</label></li>`,
    )
    .join("");
  return `<section class="decision-panel" id="decision" data-lang="${lang}" aria-labelledby="decision-title">
    <div class="decision-heading"><div><h2 id="decision-title">${c.title}</h2><p>${c.intro}</p></div><time translate="no" lang="${locale}" data-day="${decisionSources[0].at}" datetime="${decisionSources[0].at.slice(0, 10)}">${html(localDate(decisionSources[0].at, locale))}</time></div>
    <div class="decision-desk">
      <fieldset class="decision-file-list"><legend>${c.records}</legend><ul>${sources}</ul>
      <label class="decision-locale" data-controls hidden><span>${c.format}</span><select id="decision-format" title="${c.formatHint}" autocomplete="off">${Object.entries(
        formats,
      )
        .map(
          ([v, name]) =>
            `<option value="${v}" lang="${v}"${v === locale ? " selected" : ""}>${name}</option>`,
        )
        .join("")}</select></label></fieldset>
      <div class="decision-sheet"><div id="decision-reading" data-state="${initial.verdict}">${decisionResult(initial, lang, locale)}</div>
      <a class="decision-share" href="?evidence=${initial.mask}#decision" data-decision-share>${share[lang]}</a></div>
    </div>
    <div id="decision-notices"><span role="status" id="decision-feedback"></span><button type="button" id="decision-retry" hidden>${c.retry}</button></div>
    <div class="decision-explore" data-controls hidden><h3>${c.next}</h3><p>${c.shortest}</p><div id="decision-paths">${decisionPaths(initial, lang)}</div>${mapView(initial, lang)}</div>
    <script type="application/json" id="decision-initial">${JSON.stringify(initial).replaceAll("<", "\\u003c")}</script>
    <p class="decision-method">${c.scope} <a href="/source/decision.ts">${c.inspect}</a></p>
  </section>`;
}

// The portfolio pages are otherwise static. Only the bounded set of shared
// evidence selections needs a different article fragment and HTTP validator.
const sharedFindings = new WeakMap();
export async function sharedDecisionAsset(url, files) {
  const match = /^\/(?:(de)\/)?work\/paper-trail\/$/.exec(url.pathname);
  const selected = url.searchParams.getAll("evidence");
  if (
    !match ||
    selected.length !== 1 ||
    !/^(?:[0-9]|1[0-5])$/.test(selected[0])
  )
    return;
  const mask = Number(selected[0]);
  if (mask === defaultDecisionMask) return;

  const page = files[url.pathname];
  if (!page || typeof page.text !== "string") return;
  let variants = sharedFindings.get(page);
  if (!variants) {
    variants = new Map();
    sharedFindings.set(page, variants);
  }
  if (variants.has(mask)) return variants.get(mask);
  const text = page.text.replace(
    /<!--decision-start-->[\s\S]*?<!--decision-end-->/,
    () => decisionPanel(match[1] || "en", mask),
  );
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
  const etag =
    '"' +
    Array.from(digest.subarray(0, 12), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("") +
    '"';
  const variant = { text, mime: page.mime, etag };
  variants.set(mask, variant);
  return variant;
}
