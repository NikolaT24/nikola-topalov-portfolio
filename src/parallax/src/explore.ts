import { analyze, verify, validate, parseTraceJSON } from "./checker.ts";
import {
  describe,
  settings,
  incident,
  versions,
  orders,
  type Settings,
} from "./scene.ts";
const de = document.documentElement.lang === "de";
const t = (en: string, ger: string) => (de ? ger : en);
function get<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById("px-" + id);
  if (!el) throw Error("Missing element " + id);
  return el as T;
}
const input = get<HTMLInputElement>("range");
const share = get<HTMLAnchorElement>("share");
const editor = get<HTMLTextAreaElement>("editor");
const proposal = get<HTMLInputElement>("proposal");
const result = get("diagnosis");
const report = get<HTMLTextAreaElement>("report");
const lab = get("lab");
let active = { ...incident };
function redraw(next: Settings, sync = true) {
  active = next;
  const s = describe(next, de);
  get("copied").textContent = "";
  lab.dataset.legal = String(s.analysis.legal);
  lab.dataset.policy = active.mode;
  input.value = String(next.start);
  get("start").textContent = String(next.start);
  for (const mode of versions)
    get(mode).setAttribute("aria-pressed", String(mode === next.mode));
  get("b").style.left = next.start * 20 + "%";
  get("b-value").textContent = String(s.trace.ops[2].value);
  get("b-time").textContent = "[" + next.start + ", 4)";
  get("source").textContent = s.source;
  get("count").textContent = s.count + " / 6";
  get("verdict").textContent = s.label;
  get("why").textContent = s.explanation;
  get("edge").textContent = s.edge;
  get("order").textContent = s.analysis.order?.join(" → ") ?? "—";
  get("graph").setAttribute("aria-label", s.timeline);
  get("invalid").hidden = true;
  const reasons = {
    ok: t("Valid", "Gültig"),
    time: t("Breaks time order", "Zeitkonflikt"),
    value: t("Wrong value", "Falscher Wert"),
  };
  for (const [i, order] of orders.entries()) {
    const reason = s.attempts[i];
    const el = get(order);
    el.dataset.ok = String(reason === "ok");
    el.textContent = reason === "permutation" ? "—" : reasons[reason];
  }
  const link = new URL(location.pathname, location.origin);
  link.search = new URLSearchParams({
    start: String(next.start),
    mode: next.mode,
  }).toString();
  link.hash = "experiment";
  share.href = link.href;
  const other = document.getElementById(
    "px-language",
  ) as HTMLAnchorElement | null;
  if (other) {
    other.search = link.search;
    other.hash = location.hash;
  }
  report.value = [
    "Parallax · " + s.source + " · " + next.mode,
    s.timeline,
    s.label + " — " + s.explanation,
    s.question,
    link.href,
  ].join("\n\n");
  if (sync) {
    const live = new URL(location.href);
    for (const [k, v] of link.searchParams) live.searchParams.set(k, v);
    if (live.href !== location.href)
      try {
        history.replaceState(history.state, "", live);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "SecurityError"))
          throw error;
      }
  }
}
function restore() {
  const initial = settings(new URLSearchParams(location.search));
  redraw(initial ?? incident, false);
  get("invalid").hidden = !!initial;
}
input.addEventListener("input", () =>
  redraw({ ...active, start: Number(input.value) }),
);
for (const mode of versions)
  get(mode).onclick = () => redraw({ ...active, mode });
get("reset").onclick = () => redraw({ ...incident });
get("overlap").onclick = () => redraw({ mode: "local", start: 1 });
get("load").onclick = () => {
  editor.value = JSON.stringify(describe(active).trace, null, 2);
  result.textContent = "";
  proposal.value = "B W A";
};
get("copy").onclick = async () => {
  const text = report.value;
  try {
    await navigator.clipboard.writeText(text);
    if (report.value === text)
      get("copied").textContent = t("Copied", "Kopiert");
  } catch {
    report.focus();
    report.select();
    get("copied").textContent = t(
      "Selected. Use your device’s copy command.",
      "Markiert. Bitte mit der Kopierfunktion des Geräts kopieren.",
    );
  }
};
const clear = () => {
  result.textContent = "";
};
editor.oninput = proposal.oninput = clear;
get("check").onclick = () => {
  try {
    if (new TextEncoder().encode(editor.value).length > 16384)
      throw Error("size");
    const trace = validate(parseTraceJSON(editor.value));
    const order = proposal.value.trim();
    const analysis = analyze(trace);
    const code = order ? verify(trace, order.split(/\s+/)).reason : null;
    const reason = {
      ok: t("Valid order.", "Gültige Reihenfolge."),
      time: t(
        "Rejected. A completed call would have to move past a later call.",
        "Abgelehnt. Die Reihenfolge verletzt die Zeitvorgaben.",
      ),
      value: t(
        "Rejected. A read returns the wrong value.",
        "Abgelehnt. Ein Lesezugriff liefert den falschen Wert.",
      ),
      permutation: t(
        "Use each operation ID exactly once.",
        "Jede ID muss genau einmal vorkommen.",
      ),
    };
    const message = analysis.legal
      ? t("Valid order", "Gültige Reihenfolge") +
        " · " +
        analysis.order?.join(" → ")
      : analysis.cost === null
        ? t(
            "Impossible even without time constraints.",
            "Auch ohne Zeitvorgaben unmöglich.",
          )
        : t(
            "Impossible. Minimum number of reversed pairs",
            "Unmöglich. Mindestzahl umgekehrter Paare",
          ) +
          " · " +
          analysis.cost +
          " (" +
          analysis.relaxed.map((pair) => pair.join(" → ")).join(", ") +
          ")";
    result.textContent =
      (code ? t("Proposal", "Vorschlag") + " · " + reason[code] + "\n" : "") +
      message;
  } catch {
    result.textContent = t(
      "Invalid trace. Load the example to see the required fields. Use 1–12 operations with unique IDs, plain nonnegative integers and start < end. Use each field once. Maximum 16 KiB.",
      "Ungültige Eingabe. Laden Sie das Beispiel für die Feldnamen. Verwenden Sie 1–12 Operationen mit eindeutigen IDs, nichtnegativen ganzen Zahlen und Start < Ende. Jedes Feld darf nur einmal vorkommen. Höchstens 16 KiB.",
    );
  }
};
window.addEventListener("popstate", restore);
restore();
get("load").click();
for (const el of document.querySelectorAll<HTMLElement>("[data-px-js]"))
  el.hidden = false;
