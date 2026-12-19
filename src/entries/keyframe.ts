import "../app.ts";
import { get, all, versionText } from "../dom.ts";
import { experimentLink } from "../engineering/experiment-link.ts";
import {
  initial,
  present,
  readScenario,
  type Scenario,
} from "../keyframe-view.ts";

const de = document.documentElement.lang === "de";
const control = get<HTMLInputElement>("#kf-cut");
const rollout = get<HTMLInputElement>("#kf-rollout");
const buttons = all<HTMLButtonElement>("#kf-modes button");
const bound = get<HTMLButtonElement>("#kf-bound");
const link = get<HTMLAnchorElement>("#kf-link");
const message = get("#kf-message");
const controls = get("#kf-controls");
const stat = get("#kf-stat");
const count = get("#kf-tick");
const bars = get("#kf-bars");
const runs = get("#kf-runs");
const reason = get("#kf-reason");
const limit = get("#kf-limit");
const command = get("#kf-cli");

let scenario = initial;
function render(next: Scenario, sync = true) {
  scenario = next;
  const { mode, cut, rollout: replace } = next;
  const result = present(next, de);
  control.value = String(cut);
  rollout.checked = replace;
  count.textContent = String(cut);
  for (const button of buttons)
    button.setAttribute("aria-pressed", String(mode === button.dataset.mode));
  stat.textContent = result.stat;
  limit.textContent = result.limit;
  runs.innerHTML = result.panels;
  versionText(reason, result.reason);
  bars.innerHTML = result.bars;
  const earliest = result.report.earliest;
  bound.textContent =
    earliest === null
      ? de
        ? "Ersatz testen"
        : "Try replacement"
      : earliest === cut
        ? de
          ? "Einen Takt zurück"
          : "Go one tick earlier"
        : de
          ? "Ersten sicheren Takt finden"
          : "Find the first safe tick";
  const target = earliest ?? 7;
  bound.onclick = () =>
    render({
      ...next,
      cut: cut === earliest ? target - 1 : target,
      rollout: earliest === null || replace,
    });
  command.textContent =
    "node cli.mjs " + mode + " " + cut + (replace ? " --rollout" : "");
  message.hidden = true;
  experimentLink(
    link,
    { mode, cut: String(cut), rollout: replace ? "1" : "0" },
    sync,
  );
  link.hash = "experiment";
}
function restore() {
  const parsed = readScenario(new URLSearchParams(location.search));
  render(parsed ?? initial, false);
  message.hidden = !!parsed;
}
for (const button of buttons)
  button.addEventListener("click", () => {
    const mode = button.dataset.mode;
    if (
      mode === "poll" ||
      mode === "read" ||
      mode === "env" ||
      mode === "subpath"
    )
      render({ ...scenario, mode });
  });
control.addEventListener("input", () =>
  render({ ...scenario, cut: control.valueAsNumber }, false),
);
control.addEventListener("change", () =>
  render({ ...scenario, cut: control.valueAsNumber }),
);
rollout.addEventListener("change", () =>
  render({ ...scenario, rollout: rollout.checked }),
);
get("#kf-reset").addEventListener("click", () => render(initial));
restore();
window.addEventListener("popstate", restore);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) restore();
});
controls.hidden = false;
