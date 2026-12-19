import { wholeInput } from "../whole-input.ts";
import { mountCycle } from "../structures/cycle-client.ts";
import { mountPersistent } from "../structures/persistent-client.ts";
import { mountReadAtlas } from "../structures/read-atlas.ts";
import "../app.ts";
import { get } from "../dom.ts";
import { board, transcript } from "../structures/views.ts";
import { readNodeNotation } from "../structures/notation.ts";
import { onRepeatedLink } from "../structures/replay.ts";
import {
  initialList,
  initialTree,
  execute,
  linkTo,
  readValues,
  readRun,
  type Run,
} from "../structures/run.ts";

const nodeNotation = readNodeNotation();

function viewer(root: HTMLElement, initial: Run) {
  let run = initial,
    frames = execute(run),
    index = 0;
  const cursor = get<HTMLInputElement>("[data-cursor]", root);
  const previous = get<HTMLButtonElement>("[data-prev]", root);
  const next = get<HTMLButtonElement>("[data-next]", root);
  const panel = get("[data-board]", root);
  const position = get("[data-position]", root);
  const action = get("[data-action]", root);
  const note = get("[data-note]", root);
  const link = get<HTMLAnchorElement>("[data-step-link]", root);
  function seek(target: number) {
    index = Math.max(0, Math.min(target, frames.length - 1));
    const frame = frames[index];
    panel.innerHTML = board(frame, nodeNotation);
    position.textContent = `Step ${index} / ${frames.length - 1}`;
    action.textContent = frame.action;
    note.textContent = frame.note;
    cursor.value = String(index);
    cursor.setAttribute(
      "aria-valuetext",
      `Step ${index} of ${frames.length - 1}. ${frame.action}`,
    );
    previous.disabled = index === 0;
    next.disabled = index === frames.length - 1;
    link.href = linkTo(run, index);
  }
  cursor.addEventListener("input", () => seek(cursor.valueAsNumber));
  previous.addEventListener("click", () => seek(index - 1));
  next.addEventListener("click", () => seek(index + 1));
  onRepeatedLink(link, openRun);
  link.href = linkTo(run, 0);
  return (newRun: Run, step = 0) => {
    run = newRun;
    frames = execute(run);
    cursor.max = String(frames.length - 1);
    get("[data-log]", root).innerHTML = transcript(frames);
    seek(step);
  };
}
const list = viewer(get('[data-player="list"]'), initialList);
const tree = viewer(get('[data-player="tree"]'), initialTree);
const listForm = get<HTMLFormElement>("#ds-list-form");
const valuesField = get<HTMLInputElement>("#ds-values");
const error = get("#ds-list-error");
function clearListError() {
  error.textContent = "";
  valuesField.removeAttribute("aria-invalid");
}
listForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = readValues(valuesField.value);
  if (!values) {
    valuesField.setAttribute("aria-invalid", "true");
    error.textContent =
      "Use up to six comma-separated integers between −99 and 99.";
    valuesField.focus();
    return;
  }
  clearListError();
  list({ kind: "list", values });
});
const treeForm = get<HTMLFormElement>("#ds-tree-form");
const shapeField = get<HTMLSelectElement>('[name="shape"]', treeForm);
const operationField = get<HTMLSelectElement>('[name="operation"]', treeForm);
const targetField = get<HTMLInputElement>("#ds-target");
targetField.addEventListener("input", () => targetField.setCustomValidity(""));
treeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const key = wholeInput(targetField.value, -99, 99);
  targetField.setCustomValidity(
    key === null
      ? document.documentElement.lang === "de"
        ? "Geben Sie eine ganze Zahl zwischen −99 und 99 ein."
        : "Enter an integer between −99 and 99."
      : "",
  );
  if (!treeForm.reportValidity() || key === null) return;
  tree({
    kind: "tree",
    shape: shapeField.value === "chain" ? "chain" : "balanced",
    op: operationField.value === "insert" ? "insert" : "search",
    key,
  });
});
function openRun() {
  const shared = readRun(location.hash, location.search);
  if (!shared) return;
  const { run, step } = shared;
  if (run.kind === "list") {
    valuesField.value = run.values.join(", ");
    clearListError();
    list(run, step);
  } else {
    shapeField.value = run.shape;
    operationField.value = run.op;
    targetField.setCustomValidity("");
    targetField.value = String(run.key);
    tree(run, step);
  }
}
openRun();
window.addEventListener("hashchange", openRun);

mountReadAtlas();
mountCycle();
mountPersistent();
