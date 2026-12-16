import "../app.ts";
import { mountComparison } from "./comparison.ts";
import { CitationMismatch, verifiedQuotes } from "../citation-check.ts";
import { all, get } from "../dom.ts";
import { translateText } from "../localize.ts";
import type { EvidenceRequest, EvidenceResult } from "../evidence/model.ts";

const root = get(".paper-trail");
const form = get<HTMLFormElement>("#pt-query", root);
const input = get<HTMLInputElement>("#pt-input", form);
const omit = get<HTMLInputElement>('[name="omit"]', form);
const filters = all<HTMLInputElement>(
  '[type="radio"][form="pt-query"], #pt-query [name="mode"], #pt-query [name="omit"]',
  root,
);
const results = get("#pt-verdict", root);
const citations = get("#pt-citations", results);
const ledger = get(".pt-history", root);
const message = get("#pt-message", form);
const receiptId = omit.value;
const formatScore = new Intl.NumberFormat(document.documentElement.lang, {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
}).format;
let requestNumber = 0;
let activeRequest: AbortController | undefined;

// Check the complete reply before replacing any part of the last finding.
function checkReply(request: EvidenceRequest, result: EvidenceResult) {
  const cutoff = get<HTMLInputElement>(
    `[name="stage"][value="${request.stage}"]`,
    root,
  ).dataset.at!;
  const available = new Set(
    all<HTMLElement>("[data-source]", ledger)
      .filter(
        (row) =>
          row.dataset.at! <= cutoff && row.dataset.source !== request.omit,
      )
      .map((row) => row.dataset.source!),
  );
  if (
    !result ||
    !["supported", "insufficient"].includes(result.status) ||
    typeof result.answer !== "string" ||
    !result.answer.trim() ||
    typeof result.prompt !== "string" ||
    !result.prompt.trim() ||
    !Array.isArray(result.ranked) ||
    !Array.isArray(result.citations) ||
    !result.ranked.every(
      (hit) =>
        hit &&
        available.has(hit.id) &&
        [hit.score, hit.semantic, hit.lexical].every(Number.isFinite),
    ) ||
    new Set(result.ranked.map((hit) => hit.id)).size !== result.ranked.length ||
    result.citations.length !== (result.status === "supported" ? 2 : 0) ||
    new Set(result.citations).size !== result.citations.length ||
    !result.citations.every((id) => result.ranked.some((hit) => hit.id === id))
  )
    throw Error("Incomplete evidence response");
}

function showCitations(ids: string[]) {
  const links = ids.map((id) => {
    const link = document.createElement("a");
    link.href = "#source-" + id;
    link.textContent = id;
    link.setAttribute("translate", "no");
    return link;
  });
  citations.replaceChildren(...links);
  get("#pt-basis", results).hidden = links.length === 0;
}

function render(
  request: EvidenceRequest,
  result: EvidenceResult,
  language: string,
) {
  const question = get("#pt-current", results);
  question.lang = language;
  results.dataset.status = result.status;
  get("#pt-status", results).textContent = translateText(
    result.status === "supported" ? "Supported" : "Insufficient evidence",
  );
  // Keep the euro symbol next to the amount on a narrow phone. Leave the
  // original space intact so a copied question matches the submitted text.
  question.replaceChildren();
  for (const part of request.query.split(/(\b\d{1,8}(?:[.,]\d{2})? €)/g)) {
    if (/^\d{1,8}(?:[.,]\d{2})? €$/.test(part)) {
      const amount = document.createElement("span");
      amount.className = "pt-amount";
      amount.textContent = part;
      question.append(amount);
    } else question.append(part);
  }
  get("#pt-answer", results).textContent = translateText(result.answer);
  get("#pt-prompt", root).textContent = result.prompt;
  get("#pt-http", root).textContent =
    "POST /api/v1/evidence/retrieve\nContent-Type: application/json\n\n" +
    JSON.stringify(request, null, 2);
  showCitations(result.citations);
  const hits = result.ranked.slice(0, 3).map((hit) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = "#source-" + hit.id;
    link.textContent = hit.id;
    link.setAttribute("translate", "no");
    const score = document.createElement("span");
    score.textContent = formatScore(hit.score);
    item.append(link, score);
    return item;
  });
  get("#pt-top-list", root).replaceChildren(...hits);
  get("#pt-no-matches", root).hidden = hits.length > 0;

  const cutoff = get<HTMLInputElement>(
    `[name="stage"][value="${request.stage}"]`,
    root,
  ).dataset.at!;
  const timestamp = get<HTMLTimeElement>("#pt-time", results);
  timestamp.dateTime = cutoff;
  timestamp.textContent = cutoff.slice(11, 16) + " UTC";
  get("#pt-method", results).textContent = translateText(
    request.mode === "keyword" ? "Keyword" : "Hybrid",
  );
  get("#pt-omitted", results).hidden = request.omit !== receiptId;
  const bestCitation = result.ranked.find((hit) =>
    result.citations.includes(hit.id),
  )?.id;
  let available = 0;
  for (const row of all<HTMLElement>("[data-source]", ledger)) {
    const id = row.dataset.source!;
    const record = get<HTMLDetailsElement>(".pt-record", row);
    const unavailable = get(".pt-unavailable", row);
    const reason =
      row.dataset.at! > cutoff
        ? "Outside cutoff"
        : request.omit === id
          ? "Withheld"
          : "";
    record.hidden = Boolean(reason);
    unavailable.hidden = !reason;
    if (reason) {
      get("[data-source-reason]", row).textContent = translateText(reason);
      record.open = false;
    } else available++;
    const cited = result.citations.includes(id);
    row.toggleAttribute("data-cited", cited);
    // Keep the most relevant cited excerpt open when a replay changes the finding.
    record.open = id === bestCitation;
    const rank = result.ranked.find((item) => item.id === id);
    get("[data-record-state]", row).textContent = translateText(
      cited ? "Cited" : rank ? "Retrieved" : "In file",
    );
    const score = get(".pt-rankline", row);
    score.hidden = !rank;
    for (const signal of ["score", "lexical", "semantic"] as const) {
      get(`[data-signal="${signal}"]`, score).textContent = rank
        ? formatScore(rank[signal])
        : "";
    }
  }
  get("#pt-count", ledger).textContent = String(available);
}

function getRequest(): EvidenceRequest {
  const values = new FormData(form);
  return {
    query: input.value.trim(),
    mode: values.get("mode") === "keyword" ? "keyword" : "hybrid",
    stage: values.get("stage") === "before" ? "before" : "after",
    ...(omit.checked && !omit.disabled ? { omit: receiptId } : {}),
  };
}

// Start with the controls that produced the server-rendered finding, even
// if the browser restored different form values after a reload.
form.reset();
input.value = get("#pt-current", results).textContent?.trim() || input.value;
let completed = getRequest();

function restoreFilters() {
  for (const control of filters) {
    if (control.name === "stage" || control.name === "mode")
      control.checked = control.value === completed[control.name];
  }
  omit.disabled = completed.stage === "before";
  omit.checked = completed.omit === receiptId;
}

function questionLanguage() {
  const match = all<HTMLButtonElement>("[data-preset]", form).find(
    (button) =>
      button.dataset.de === input.value || button.dataset.en === input.value,
  );
  return match
    ? match.dataset.de === input.value
      ? "de"
      : "en"
    : document.documentElement.lang;
}
async function investigate(
  language = questionLanguage(),
  fromComparison = false,
) {
  const epoch = ++requestNumber;
  activeRequest?.abort();
  if (!input.value.trim()) input.value = "";
  if (!form.reportValidity()) {
    restoreFilters();
    activeRequest = undefined;
    results.removeAttribute("aria-busy");
    message.textContent = "";
    return;
  }
  const controller = new AbortController();
  activeRequest = controller;
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  const request = getRequest();
  results.setAttribute("aria-busy", "true");
  message.textContent = translateText("Checking the records…");
  try {
    const reply = await fetch("/api/v1/evidence/retrieve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    if (!reply.ok) throw Error();
    const result: EvidenceResult = await reply.json();
    if (epoch !== requestNumber) return;
    checkReply(request, result);
    render(request, result, language);
    if (fromComparison && location.hash.startsWith("#source-"))
      openCitation(location.hash.slice(1));
    completed = request;
    if (!fromComparison) rememberFinding(request);
    message.textContent = translateText(
      result.status === "supported" ? "Supported" : "Insufficient evidence",
    );
  } catch {
    if (epoch !== requestNumber) return;
    restoreFilters();
    if (fromComparison) rememberFinding(completed);
    message.textContent = translateText(
      "The request failed. The last completed finding is still shown. Try again.",
    );
  } finally {
    window.clearTimeout(timeout);
    if (epoch === requestNumber) {
      results.removeAttribute("aria-busy");
      activeRequest = undefined;
    }
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void investigate();
});

for (const control of filters)
  control.addEventListener("change", () => {
    // A filter change replays the last question when the draft is blank.
    if (!input.value.trim()) input.value = completed.query;
    if (control.name === "stage") {
      omit.disabled = control.value === "before";
      if (omit.disabled) omit.checked = false;
    }
    void investigate();
  });

for (const button of all<HTMLButtonElement>("[data-preset]", form))
  button.addEventListener("click", () => {
    input.value =
      button.dataset[document.documentElement.lang] || button.dataset.en!;
    void investigate();
  });

const rememberFinding = mountComparison((request, language, navigate) => {
  // The initial HTML for a saved link already carries the exact finding,
  // request and available records. Don't fetch it again or close its citation.
  if (
    !navigate &&
    !activeRequest &&
    completed.omit === request.omit &&
    completed.query === request.query &&
    completed.mode === request.mode &&
    completed.stage === request.stage
  )
    return;
  input.value = request.query;
  for (const control of filters) {
    if (control.name === "stage" || control.name === "mode")
      control.checked = control.value === request[control.name];
  }
  omit.checked = request.omit === receiptId;
  omit.disabled = request.stage === "before";
  if (navigate) {
    const demo = get("#demo", root);
    demo.scrollIntoView({ block: "start" });
    demo.focus({ preventScroll: true });
  }
  void investigate(language, true);
});

function openCitation(id: string) {
  const record = document.getElementById(id);
  if (!(record instanceof HTMLDetailsElement) || record.hidden) return;
  record.open = true;
}

root.addEventListener("click", (event) => {
  const link =
    event.target instanceof Element ? event.target.closest("a") : null;
  if (link?.getAttribute("href")?.startsWith("#source-"))
    openCitation(link.hash.slice(1));
});
window.addEventListener("hashchange", () =>
  openCitation(location.hash.slice(1)),
);
openCitation(location.hash.slice(1));
form.hidden = false;
get(".pt-clock", root).hidden = false;
root.setAttribute("data-enhanced", "");

// A direct link can be positioned before the query form above it expands.
const arrival = location.hash;
if (
  [
    "#translation",
    "#demo",
    "#decision",
    "#citation-check",
    "#reference-check",
  ].includes(arrival) ||
  arrival.startsWith("#source-")
) {
  const align = () => {
    if (location.hash !== arrival) return;
    const target = document.getElementById(arrival.slice(1));
    // An unavailable citation still has a visible timestamp and reason.
    const row = target?.hidden
      ? target.closest<HTMLElement>("[data-source]")
      : target;
    row?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  if (document.readyState === "complete") align();
  else {
    // Never move a control away between pointerdown and click.
    const arrivalEvents = new AbortController();
    const cancel = () => arrivalEvents.abort();
    for (const name of ["pointerdown", "keydown", "wheel", "touchstart"])
      window.addEventListener(name, cancel, {
        capture: true,
        passive: true,
        signal: arrivalEvents.signal,
      });
    window.addEventListener(
      "load",
      () => {
        cancel();
        align();
      },
      { once: true, signal: arrivalEvents.signal },
    );
  }
}

// Keep this replay tied to its signed receipt even when the search above changes.
function bindCitationCheck() {
  const check = get(".pt-check", root);
  const controls = get(".pt-samples", check);
  const buttons = all<HTMLButtonElement>("[data-sample]", controls);
  const status = get("#pt-check-status", check);
  const passages: { id: string; text: string }[] = JSON.parse(
    get("#pt-check-documents", check).textContent!,
  );
  const [invoice, signed, other] = passages;

  function show(sample: string) {
    const doc = sample === "other" ? other : signed;
    const quote =
      sample === "altered"
        ? doc.text.replace("12 units", "14 units")
        : doc.text;
    const reply = {
      decision: "supported",
      evidence: [
        { id: invoice.id, quote: invoice.text },
        { id: doc.id, quote },
      ],
    };
    for (const button of buttons)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.sample === sample),
      );
    get("#pt-check-id", check).textContent = doc.id;
    get("#pt-check-quote", check).textContent = quote;
    try {
      verifiedQuotes(reply, [invoice.id, signed.id], passages);
      status.dataset.verified = "true";
      status.textContent = translateText(
        "Verified. Both records belong to PO-1042 and both quotations match.",
      );
    } catch (error) {
      if (!(error instanceof CitationMismatch)) throw error;
      status.textContent = translateText(
        error.field === "id"
          ? "Rejected. GR-117 is genuine, but it belongs to PO-1041."
          : "Rejected. The model quoted 14 units. GR-118 records 12.",
      );
      status.dataset.verified = "false";
    }
  }
  for (const button of buttons)
    button.addEventListener("click", () => show(button.dataset.sample!));
  show("exact");
  controls.hidden = false;
}
bindCitationCheck();

import "./decision.ts";
import "./reference.ts";
