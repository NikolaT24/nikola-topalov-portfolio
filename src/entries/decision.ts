import { decisionCopy, decisionLanguage, formats } from "../decision-copy.ts";
import {
  decisionPaths,
  decisionResult,
  localDate,
  money,
} from "../decision-display.ts";
import type { DecisionAnalysis } from "../evidence/decision.ts";
import { get, all } from "../dom.ts";

const panel = get<HTMLElement>("#decision");
const lang = decisionLanguage(panel.dataset.lang ?? "en");
const c = decisionCopy[lang];
const switches = all<HTMLInputElement>("[data-bit]", panel);
const reading = get<HTMLElement>("#decision-reading", panel);
const paths = get<HTMLElement>("#decision-paths", panel);
const display = get<HTMLSelectElement>("#decision-format", panel);
const feedback = get<HTMLElement>("#decision-feedback", panel);
const retry = get<HTMLButtonElement>("#decision-retry", panel);
const share = get<HTMLAnchorElement>("[data-decision-share]", panel);
let result: DecisionAnalysis = JSON.parse(
  get<HTMLScriptElement>("#decision-initial", panel).textContent ?? "",
);
const expectedStates = result.states;
let request: AbortController | undefined;
let failedMask: number | undefined;
let locale = get<HTMLOptionElement>("option[selected]", display).value;
let historyMask = result.mask;

function syncChecks(mask: number) {
  for (const control of switches)
    control.checked = !!(mask & Number(control.dataset.bit));
}

function syncControls() {
  if (!request) syncChecks(result.mask);
  display.value = locale;
}

function saveMask(mask: number) {
  const url = new URL(location.href);
  url.searchParams.set("evidence", String(mask));
  if (url.href !== location.href) history.replaceState(history.state, "", url);
  historyMask = mask;
}

function syncShare() {
  const url = new URL(location.href);
  url.searchParams.set("evidence", String(result.mask));
  url.hash = "decision";
  share.href = url.href;
  for (const link of all<HTMLAnchorElement>("[data-decision-language]")) {
    const target = new URL(link.href);
    target.searchParams.set("evidence", String(result.mask));
    link.href = target.href;
  }
}

function paint(next = result) {
  // Prepare both fragments before committing a response or changing its link.
  const finding = decisionResult(next, lang, locale);
  const choices = decisionPaths(next, lang);
  if (next.mask !== result.mask) saveMask(next.mask);
  result = next;
  reading.dataset.state = result.verdict;
  reading.innerHTML = finding;
  paths.innerHTML = choices;
  for (const button of all<HTMLButtonElement>(
    ".decision-map [data-mask]",
    panel,
  )) {
    button.setAttribute(
      "aria-pressed",
      String(Number(button.dataset.mask) === result.mask),
    );
  }
  syncShare();
}

async function apply(mask: number, focusFinding = false) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  failedMask = undefined;
  retry.hidden = true;
  syncChecks(mask);
  if (mask === result.mask) {
    if (historyMask !== mask) saveMask(mask);
    request = undefined;
    reading.removeAttribute("aria-busy");
    feedback.textContent = "";
    return;
  }
  reading.setAttribute("aria-busy", "true");
  feedback.textContent = c.busy;
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch("/api/v1/evidence/decision?mask=" + mask, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Decision request failed");
    const next: DecisionAnalysis = await response.json();
    if (request !== controller) return;
    if (
      next.mask !== mask ||
      next.verdict !== expectedStates[mask] ||
      !Array.isArray(next.citations) ||
      !Array.isArray(next.missing) ||
      !Array.isArray(next.conflicts) ||
      !Array.isArray(next.alternatives) ||
      next.alternatives.length !== 2 ||
      next.alternatives.some((option) => !option.changes?.length) ||
      (next.verdict !== "review" &&
        !Number.isSafeInteger(next.overOrderMinor ?? next.unreceivedMinor))
    )
      throw new Error("Unexpected decision response");
    paint(next);
    syncChecks(mask);
    feedback.textContent = c.states[result.verdict];
    if (focusFinding)
      get("#decision-verdict", panel).focus({ preventScroll: true });
  } catch {
    if (request !== controller) return;
    failedMask = mask;
    syncChecks(result.mask);
    // History navigation changes the URL before we know the request succeeded.
    if (historyMask !== result.mask) saveMask(result.mask);
    syncShare();
    feedback.textContent = c.error;
    retry.hidden = false;
  } finally {
    window.clearTimeout(timeout);
    if (request === controller) {
      request = undefined;
      reading.removeAttribute("aria-busy");
    }
  }
}

for (const el of switches) {
  el.disabled = false;
  el.addEventListener("change", () => {
    const mask = switches.reduce(
      (n, item) => n | (item.checked ? Number(item.dataset.bit) : 0),
      0,
    );
    void apply(mask);
  });
}
panel.addEventListener("click", (event) => {
  const button =
    event.target instanceof Element &&
    event.target.closest<HTMLButtonElement>("button[data-mask]");
  if (button) void apply(Number(button.dataset.mask), paths.contains(button));
});
display.addEventListener("change", () => {
  if (!Object.hasOwn(formats, display.value)) return;
  locale = display.value;
  for (const el of all<HTMLElement>("[data-minor]", panel)) {
    el.lang = locale;
    el.textContent = money(Number(el.dataset.minor), locale);
  }
  const day = get<HTMLElement>("[data-day]", panel);
  day.lang = locale;
  day.textContent = localDate(day.dataset.day!, locale);
  paint();
});
retry.addEventListener("click", () => {
  if (failedMask !== undefined) void apply(failedMask, true);
});
for (const block of all<HTMLElement>("[data-controls]", panel))
  block.hidden = false;
window.addEventListener("popstate", () => {
  const values = new URL(location.href).searchParams.getAll("evidence");
  const mask =
    values.length === 1 && /^(?:[0-9]|1[0-5])$/.test(values[0])
      ? Number(values[0])
      : 7;
  // Following an in-page citation can also fire popstate. Keep the pending
  // selection unless the history entry actually requested different evidence.
  if (historyMask !== mask) {
    historyMask = mask;
    void apply(mask);
  }
  syncShare();
});
window.addEventListener("paper-trail-selection", syncShare);
// Browser-restored form fields can differ from the server-rendered finding.
window.addEventListener("pageshow", syncControls);
syncControls();
syncShare();
