import { get, all } from "../dom.ts";
import {
  nearLine,
  ordinary,
  orient,
  exactProducts,
  coordinateLimit,
  signLabel,
  type Triangle,
} from "./precision.ts";
import { precisionDisplay, formatted } from "./views.ts";
import { runCheck } from "./run-check.ts";
import { experimentLink } from "./experiment-link.ts";

import { wholeInput } from "../whole-input.ts";

export function mountPrecision() {
  const preset = get<HTMLSelectElement>("#kernel-preset"),
    form = get<HTMLFormElement>("#coords-form"),
    inputs = all<HTMLInputElement>("[data-coord]");
  const seed = get<HTMLInputElement>("#kernel-seed"),
    run = get<HTMLButtonElement>("#kernel-verify");
  const options = {
    plus: nearLine(1),
    minus: nearLine(-1),
    zero: nearLine(0),
    ordinary,
  };
  const query = new URLSearchParams(location.search);
  let points: Triangle = options.plus,
    selection: keyof typeof options | "custom" = "plus",
    generation = 0;
  function decode(raw: string | null): Triangle | null {
    if (!raw || !/^-?\d+(,-?\d+){5}$/.test(raw)) return null;
    const values = raw.split(",").map(Number);
    if (
      values.some((v) => !Number.isInteger(v) || Math.abs(v) > coordinateLimit)
    )
      return null;
    return [
      [values[0], values[1]],
      [values[2], values[3]],
      [values[4], values[5]],
    ];
  }
  function identify(t: Triangle): keyof typeof options | "custom" {
    const found = Object.entries(options).find(
      ([, known]) => known.flat().join(",") === t.flat().join(","),
    );
    return found ? (found[0] as keyof typeof options) : "custom";
  }
  function coordinates() {
    const values = inputs.map((input) =>
      wholeInput(input.value, -coordinateLimit, coordinateLimit),
    );
    return decode(values.join(","));
  }
  function permalink(sync = false) {
    const link = get<HTMLAnchorElement>("#kernel-permalink");
    const draft = coordinates();
    const s = wholeInput(seed.value, 0, 0xffffffff);
    // Reserve its space so editing a field does not move the controls below.
    link.style.visibility = !draft || s === null ? "hidden" : "";
    if (!draft || s === null) {
      link.removeAttribute("href");
      return;
    }
    const serialized = draft.flat().join(",");
    experimentLink(
      link,
      { points: serialized, seed: String(s) },
      sync && serialized === points.flat().join(","),
    );
  }
  function draw(sync = true) {
    points.flat().forEach((v, i) => (inputs[i].value = String(v)));
    preset.value = selection;
    const r = orient(points),
      [p, q] = exactProducts(points);
    get("#precision-board").innerHTML = precisionDisplay(points);
    get("#product-p").textContent = p.toString();
    get("#product-q").textContent = q.toString();
    get("#error-bound").textContent = r.bound.toPrecision(4);
    get("#coord-status").textContent =
      signLabel(r.sign) +
      " · " +
      (r.path === "exact" ? "exact integer fallback" : "certified fast path") +
      ".";
    permalink(sync);
  }
  function seedChanged(sync: boolean) {
    generation++;
    run.disabled = false;
    for (const id of [
      "#kernel-tested",
      "#kernel-misses",
      "#kernel-errors",
      "#kernel-fallbacks",
    ])
      get(id).textContent = "—";
    get("#verify-status").textContent = "Run the verifier for this seed.";
    permalink(sync);
  }
  preset.onchange = () => {
    const key = preset.value as keyof typeof options;
    if (!Object.hasOwn(options, key)) return;
    selection = key;
    points = options[key];
    draw();
  };
  for (const field of inputs)
    field.addEventListener("input", () => {
      preset.value = "custom";
      get("#coord-status").textContent =
        "Apply the edited coordinates to update the result.";
      permalink();
    });
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const t = coordinates();
    if (!t) {
      get("#coord-status").textContent =
        "Enter six integers between −1,000,000,000 and 1,000,000,000.";
      return;
    }
    points = t;
    selection = identify(points);
    draw();
  };
  seed.oninput = () => seedChanged(true);
  run.onclick = async () => {
    const s = wholeInput(seed.value, 0, 0xffffffff);
    if (s === null) {
      get("#verify-status").textContent =
        "Choose an integer seed from 0 to 4,294,967,295.";
      seed.focus();
      return;
    }
    seed.value = String(s);
    const version = ++generation;
    run.disabled = true;
    get("#verify-status").textContent =
      "Comparing signs against the independent oracle…";
    try {
      const response = await runCheck({ kind: "precision", seed: s });
      if (version !== generation || response.kind !== "precision") return;
      const v = response.result;
      get("#kernel-tested").textContent = formatted(v.tested);
      get("#kernel-misses").textContent = formatted(v.naiveMisses);
      get("#kernel-errors").textContent = formatted(v.disagreements);
      get("#kernel-fallbacks").textContent = formatted(v.fallbacks);
      get("#verify-status").textContent =
        "Verification complete · seed " + s + ".";
    } catch {
      if (version === generation)
        get("#verify-status").textContent =
          "The check could not finish. Run it again.";
    } finally {
      if (version === generation) run.disabled = false;
    }
  };
  const shared = decode(query.get("points"));
  if (shared) {
    points = shared;
    selection = identify(points);
  }
  const start = wholeInput(query.get("seed") ?? "", 0, 0xffffffff) ?? 42;
  seed.value = String(start);
  if (start !== 42) seedChanged(false);
  draw(false);
  preset.disabled = false;
}
