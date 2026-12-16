import { all, get } from "../dom.ts";
import {
  makeSchedule,
  replay,
  stepDescription,
  explore,
  type Pattern,
  type ClientCount,
  type Policy,
} from "./concurrency.ts";
import { raceDisplay, traceRows, formatted } from "./views.ts";
import { runCheck } from "./run-check.ts";
import { experimentLink } from "./experiment-link.ts";
export function mountRace() {
  const url = new URL(location.href),
    params = url.searchParams;
  const clients = get<HTMLSelectElement>("#race-clients"),
    pattern = get<HTMLSelectElement>("#race-pattern");
  const readyCount = Number(params.get("clients"));
  let n: ClientCount = readyCount === 3 || readyCount === 4 ? readyCount : 2;
  let policy: Policy = params.get("policy") === "cas" ? "cas" : "split";
  const suppliedOrder = params.get("order");
  let order: Pattern | "witness" =
    suppliedOrder === "serial" ||
    suppliedOrder === "reverse" ||
    suppliedOrder === "witness"
      ? suppliedOrder
      : "reads-first";
  let witness = order === "witness" ? explore(n, "split").firstWitness : null;
  const sequence = () =>
    order === "witness" && witness
      ? witness
      : makeSchedule(n, order === "witness" ? "reads-first" : order);
  let steps = replay(n, sequence(), policy),
    step = steps.length;
  const queryStep = params.get("step");
  if (queryStep !== null && /^\d+$/.test(queryStep))
    step = Math.min(Number(queryStep), steps.length);
  const cursor = get<HTMLInputElement>("#race-cursor"),
    prev = get<HTMLButtonElement>("#race-back"),
    next = get<HTMLButtonElement>("#race-next");
  const play = get<HTMLButtonElement>("#race-play"),
    sweep = get<HTMLButtonElement>("#race-explore"),
    loadWitness = get<HTMLButtonElement>("#race-witness");
  const extra = new Option("First failing order", "witness");
  pattern.add(extra);
  let clock: ReturnType<typeof setTimeout> | undefined,
    generation = 0,
    checked = n === 2;
  if (checked) witness = explore(2, "split").firstWitness;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function playLabel() {
    play.textContent =
      reduced.matches && step < steps.length ? "Show result" : "Replay trace";
  }
  reduced.addEventListener?.("change", () => halt());
  function halt() {
    if (clock !== undefined) clearTimeout(clock);
    clock = undefined;
    playLabel();
  }
  function draw(announce = false) {
    if (clock === undefined) playLabel();
    clients.value = String(n);
    extra.disabled = !witness;
    pattern.value = order;
    all<HTMLButtonElement>("[data-policy]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.policy === policy)),
    );
    get("#policy-note").textContent =
      policy === "split"
        ? "A client that observed a free seat writes its ID even if another client has since claimed it."
        : "A client confirms only if compare-exchange changes the current owner from free to its own ID.";
    get("#race-board").innerHTML = raceDisplay(steps, step, n);
    get("#race-events").innerHTML = traceRows(steps, step);
    cursor.max = String(steps.length);
    cursor.value = String(step);
    prev.disabled = step === 0;
    next.disabled = step === steps.length;
    get("#race-position").textContent = step + " / " + steps.length;
    if (announce)
      get("#race-live").textContent =
        step === 0
          ? "Initial state. The seat is free."
          : stepDescription(steps[step - 1]) +
            " " +
            steps[step - 1].receipts +
            (steps[step - 1].receipts === 1
              ? " confirmation."
              : " confirmations.");
    experimentLink(
      get<HTMLAnchorElement>("#race-permalink"),
      { clients: String(n), policy, order, step: String(step) },
      announce,
    );
  }
  function refresh() {
    halt();
    steps = replay(n, sequence(), policy);
    step = steps.length;
    draw(true);
  }
  function markPending() {
    checked = false;
    generation++;
    loadWitness.disabled = true;
    sweep.disabled = false;
    get("#explore-clients").textContent = n + " clients";
    for (const id of ["#schedule-total", "#split-fail", "#cas-fail"])
      get(id).textContent = "—";
    get("#sweep-status").textContent =
      "Ready to check the selected " + n + " clients.";
  }
  all<HTMLButtonElement>("[data-policy]").forEach(
    (b) =>
      (b.onclick = () => {
        policy = b.dataset.policy as Policy;
        refresh();
      }),
  );
  clients.onchange = () => {
    n = Number(clients.value) as ClientCount;
    if (order === "witness") order = "reads-first";
    witness = null;
    markPending();
    refresh();
  };
  pattern.onchange = () => {
    order = pattern.value as Pattern | "witness";
    refresh();
  };
  cursor.oninput = () => {
    halt();
    step = Number(cursor.value);
    draw(true);
  };
  prev.onclick = () => {
    halt();
    step = Math.max(0, step - 1);
    draw(true);
  };
  next.onclick = () => {
    halt();
    step = Math.min(steps.length, step + 1);
    draw(true);
  };
  play.onclick = () => {
    if (clock !== undefined) {
      halt();
      return;
    }
    if (reduced.matches) {
      step = step === steps.length ? 0 : steps.length;
      draw(true);
      return;
    }
    if (step === steps.length) step = 0;
    draw(true);
    play.textContent = "Pause";
    const advance = () => {
      step++;
      draw(true);
      if (step < steps.length) clock = setTimeout(advance, 620);
      else halt();
    };
    clock = setTimeout(advance, 620);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) halt();
  });
  window.addEventListener("pagehide", halt);
  sweep.onclick = async () => {
    const version = ++generation;
    sweep.disabled = true;
    loadWitness.disabled = true;
    get("#sweep-status").textContent = "Exploring schedules…";
    try {
      const answer = await runCheck({ kind: "schedules", clients: n });
      if (version !== generation || answer.kind !== "schedules") return;
      const { split, cas } = answer.result;
      checked = true;
      witness = split.firstWitness;
      extra.disabled = !witness;
      get("#schedule-total").textContent = formatted(split.total);
      get("#split-fail").textContent = formatted(split.violations);
      get("#cas-fail").textContent = formatted(cas.violations);
      get("#sweep-status").textContent =
        "Checked every legal ordering for " + n + " clients.";
    } catch {
      if (version === generation)
        get("#sweep-status").textContent =
          "The check could not finish. Run it again.";
    } finally {
      if (version === generation) {
        sweep.disabled = false;
        loadWitness.disabled = !checked || !witness;
      }
    }
  };
  loadWitness.onclick = () => {
    if (!witness) return;
    policy = "split";
    order = "witness";
    refresh();
    get("#race-board").scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  if (n !== 2) markPending();
  draw();
  clients.disabled = false;
  pattern.disabled = false;
}
