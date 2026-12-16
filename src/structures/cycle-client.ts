import { all, get } from "../dom.ts";
import { cycleExperiment } from "./cycle.ts";
import { readNodeNotation, nodeSpeech } from "./notation.ts";
import { onRepeatedLink, readLoop } from "./replay.ts";
import {
  addressOptions,
  cycleDiagram,
  detectFrame,
  meeting,
  recoveryText,
  registerKey,
  walkingRule,
  resultMarkup,
  tailLink,
  type CycleMethod,
} from "./cycle-view.ts";

// Trace actions are fixed algorithm messages containing decimal node addresses.
function formatNodeText(action: string, render: (id: number) => string) {
  return action.replace(/\bn(\d+)\b/g, (_, id: string) => render(Number(id)));
}

export function mountCycle() {
  const section = get("#cycle");
  const count = get<HTMLSelectElement>("#cy-count", section);
  const join = get<HTMLSelectElement>("#cy-join", section);
  const guess = get<HTMLSelectElement>("#cy-guess", section);
  const check = get<HTMLButtonElement>("#cy-check", section);
  const feedback = get("#cy-feedback", section);
  const range = get<HTMLInputElement>("#cy-read", section);
  const next = get<HTMLButtonElement>("[data-cy-next]", section);
  const end = get<HTMLButtonElement>("[data-cy-end]", section);
  const tabs = all<HTMLButtonElement>("[data-cy-method]", section);
  // Compile TeX on the server. Classic OS choice dialogs get single-line subscript labels.
  const rich =
    "HTMLSelectedContentElement" in window &&
    CSS.supports("appearance", "base-select");
  const typesetNodes = readNodeNotation();
  const pickerNodes = rich ? typesetNodes : [];
  if (rich) {
    for (const select of [join, guess]) {
      select.classList.add("cy-math-picker");
      select.insertAdjacentHTML(
        "afterbegin",
        '<button type="button" class="cy-selected" tabindex="-1"><selectedcontent></selectedcontent></button>',
      );
    }
  }
  let experiment = cycleExperiment();
  let method: CycleMethod = "floyd";
  let tick = 0;
  let max = 0;
  let optionCount = 0;

  function redraw() {
    max = Math.max(
      experiment.floyd.detectionReads,
      experiment.brent.detectionReads,
    );
    const frame = detectFrame(experiment[method], tick);
    get("[data-cy-map]", section).innerHTML = cycleDiagram(
      experiment,
      method,
      tick,
      typesetNodes,
    );
    get("[data-cy-registers]", section).innerHTML = registerKey(
      experiment,
      method,
      tick,
      typesetNodes,
    );
    get("[data-cy-action]", section).innerHTML = formatNodeText(
      frame.action,
      (id) => typesetNodes[id],
    );
    get("[data-cy-rule]", section).textContent = walkingRule[method];
    for (const key of ["floyd", "brent"] as const) {
      const current = Math.min(tick, experiment[key].detectionReads);
      get(`[data-cy-total="${key}"]`, section).textContent = String(current);
      const meter = get<HTMLProgressElement>(
        `[data-cy-meter="${key}"]`,
        section,
      );
      meter.max = max;
      meter.value = current;
    }
    range.max = String(max);
    range.value = String(tick);
    range.setAttribute(
      "aria-valuetext",
      `${tick} of ${max} link reads. ${formatNodeText(frame.action, nodeSpeech)}`,
    );
    get("[data-cy-step]", section).textContent = `${tick} / ${max}`;
    next.disabled = tick === max;
    end.disabled = tick === max;
    for (const tab of tabs)
      tab.setAttribute("aria-pressed", String(tab.dataset.cyMethod === method));
  }

  function load(size: number, entry: number | null) {
    experiment = cycleExperiment(size, entry);
    count.value = String(size);
    if (size !== optionCount) {
      // Keep the select button mounted so its native selectedcontent follows every edit.
      join.options.length = 0;
      guess.options.length = 0;
      join.insertAdjacentHTML(
        "beforeend",
        addressOptions(size, entry, false, pickerNodes),
      );
      guess.insertAdjacentHTML(
        "beforeend",
        addressOptions(size, null, true, pickerNodes),
      );
      optionCount = size;
    }
    join.value = String(entry);
    guess.value = "";
    feedback.textContent = "";
    check.disabled = true;
    tick = 0;
    get("[data-cy-tail]", section).innerHTML = tailLink(
      experiment,
      typesetNodes,
    );
    get("[data-cy-result]", section).innerHTML = resultMarkup(
      experiment,
      typesetNodes,
    );
    get("[data-cy-recovery]", section).textContent = recoveryText(experiment);
    get<HTMLDetailsElement>(".cy-results", section).open = false;
    redraw();
  }
  function rewire() {
    const size = Number(count.value);
    const entry =
      join.value === "null" ? null : Math.min(size - 1, Number(join.value));
    load(size, entry);
  }
  count.addEventListener("change", rewire);
  join.addEventListener("change", rewire);
  guess.addEventListener("change", () => {
    check.disabled = guess.value === "";
    feedback.textContent = "";
  });
  check.addEventListener("click", () => {
    const answer = meeting(experiment);
    const correct = guess.value === String(answer);
    const where =
      answer === null
        ? "The fast pointer reaches null before the two meet."
        : `Floyd’s first meeting is at ${typesetNodes[answer]} after ${experiment.floyd.detectionReads} reads.`;
    feedback.innerHTML = (correct ? "Correct. " : "Trace result. ") + where;
  });
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      method = tab.dataset.cyMethod === "brent" ? "brent" : "floyd";
      redraw();
    }),
  );
  range.addEventListener("input", () => {
    tick = range.valueAsNumber;
    redraw();
  });
  next.addEventListener("click", () => {
    tick = Math.min(tick + 1, max);
    redraw();
  });
  end.addEventListener("click", () => {
    tick = max;
    redraw();
  });
  const shared = readLoop(location.search);
  if (shared) {
    const replay = () => {
      if (location.hash !== "#cycle") return;
      method = "floyd";
      load(shared.size, shared.entry);
    };
    onRepeatedLink(get<HTMLAnchorElement>("#read-replay"), replay);
    window.addEventListener("hashchange", replay);
    if (location.hash === "#cycle") return replay();
  }
  rewire();
}
