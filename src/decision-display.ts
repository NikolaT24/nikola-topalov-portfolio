import { decisionCopy } from "./decision-copy.ts";
import type { DecisionLanguage } from "./decision-copy.ts";
import type { DecisionAnalysis } from "./evidence/decision.ts";

export function money(amount: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(amount / 100);
}
export function localDate(at: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(at));
}
export function html(value: string) {
  return value.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
}
export function decisionResult(
  result: DecisionAnalysis,
  lang: DecisionLanguage,
  locale: string,
) {
  const c = decisionCopy[lang];
  const amount =
    result.verdict === "review"
      ? null
      : (result.overOrderMinor ?? result.unreceivedMinor);
  const reason =
    result.verdict === "hold"
      ? result.conflicts.length === 2
        ? c.both
        : result.conflicts[0] === "order"
          ? c.order
          : c.receipt
      : c[result.verdict];
  const records = (ids: string[]) =>
    ids
      .map(
        (id) =>
          `<a href="#decision-record-${encodeURIComponent(id)}">${html(id)}</a>`,
      )
      .join(" ");
  return `<span class="decision-balance-label">${c.balance}</span>
    <p class="decision-amount" data-unknown="${amount === null}"${amount === null ? "" : ` translate="no" lang="${html(locale)}"`}>${amount === null ? c.unknown : html(money(amount, locale))}</p>
    <h3 id="decision-verdict" data-state="${html(result.verdict)}" tabindex="-1">${c.states[result.verdict]}</h3>
    <p class="decision-reason">${reason}</p>
    ${result.citations.length ? `<p class="decision-citations"><span>${c.basis}</span> ${records(result.citations)}</p>` : ""}
    ${result.missing.length ? `<p class="decision-citations"><span>${c.missing}</span> ${records(result.missing)}</p>` : ""}`;
}
export function decisionPaths(
  result: DecisionAnalysis,
  lang: DecisionLanguage,
) {
  const c = decisionCopy[lang];
  return result.alternatives
    .map(({ verdict, changes }) => {
      const buttons = changes
        .map((change) => {
          const steps = [
            ...change.added.map((id) => c.add + " " + id),
            ...change.removed.map((id) => c.remove + " " + id),
          ];
          const label = steps.join(" · ");
          return `<button type="button" data-mask="${Number(change.mask)}" aria-label="${html(label + " · " + c.states[verdict])}">${html(label)}</button>`;
        })
        .join("");
      return `<div class="decision-destination"><strong>${c.states[verdict]}</strong><div>${buttons}</div></div>`;
    })
    .join("");
}
