import { get, all } from "./dom.ts";
import {
  initialBookedSeats,
  reserve,
  initialCentres,
  seededCloud,
  clusterStep,
  clusterError,
} from "./domain.ts";
import { cloudPlot, linePlot } from "./figures.ts";
import { localizedReading, readingLanguage } from "./language.ts";
function lines() {
  const locale = readingLanguage();
  const slope = get<HTMLInputElement>("#line-slope"),
    offset = get<HTMLInputElement>("#line-offset");
  function draw() {
    const m = Number(slope.value),
      b = Number(offset.value);
    const { drawing, message, kind } = linePlot(m, b, locale);
    get<SVGGElement>("#line-drawing").innerHTML = drawing;
    get("#line-result").textContent = message;
    get<HTMLOutputElement>("#slope-out").value = localizedReading(
      String(m),
      locale,
    );
    get<HTMLOutputElement>("#offset-out").value = localizedReading(
      String(b),
      locale,
    );
    const active =
      kind === "coincident"
        ? "same"
        : kind === "parallel"
          ? "parallel"
          : "cross";
    all<HTMLButtonElement>("[data-preset]").forEach((k) =>
      k.setAttribute("aria-pressed", String(k.dataset.preset === active)),
    );
  }
  all<HTMLButtonElement>("[data-preset]").forEach(
    (k) =>
      (k.onclick = () => {
        const preset = k.dataset.preset;
        slope.value = preset === "cross" ? "-1" : ".5";
        offset.value =
          preset === "same" ? "1" : preset === "parallel" ? "-1" : "2";
        draw();
      }),
  );
  slope.oninput = draw;
  offset.oninput = draw;
  draw();
}
function seats() {
  let occupied = new Set(initialBookedSeats);
  const field = get<HTMLInputElement>("#seat-batch"),
    status = get("#seat-result");
  const selected = () =>
    field.value.trim()
      ? field.value
          .trim()
          .toUpperCase()
          .split(/[\s,]+/)
          .filter(Boolean)
      : [];
  function paint() {
    const requested = new Set(selected());
    all<HTMLButtonElement>("[data-seat]").forEach((button) => {
      const s = button.dataset.seat!,
        booked = occupied.has(s);
      button.disabled = booked;
      button.classList.toggle("booked", booked);
      button.setAttribute("aria-pressed", String(!booked && requested.has(s)));
      button.setAttribute("aria-label", `Seat ${s}${booked ? ", booked" : ""}`);
    });
  }
  function refreshSelection() {
    const draft = selected();
    const result = reserve(4, 6, occupied, draft);
    status.textContent =
      draft.length === 0
        ? "Selection cleared."
        : !result.ok
          ? result.reason + " Inventory unchanged."
          : String(draft.length) +
            (draft.length === 1 ? " seat selected." : " seats selected.");
    paint();
  }
  all<HTMLButtonElement>("[data-seat]").forEach((button) => {
    button.onclick = () => {
      const batch = selected();
      const seat = button.dataset.seat!;
      // A click on a different seat must not silently correct a duplicate.
      field.value = (
        batch.includes(seat)
          ? batch.filter((s) => s !== seat)
          : [...batch, seat]
      ).join(", ");
      refreshSelection();
    };
  });
  field.oninput = refreshSelection;
  function book() {
    const request = selected(),
      result = reserve(4, 6, occupied, request);
    if (!result.ok)
      status.textContent = result.reason + " Inventory unchanged.";
    else {
      occupied = result.occupied;
      field.value = "";
      status.textContent =
        "Reserved " +
        request.join(", ") +
        ". " +
        (24 - occupied.size) +
        (occupied.size === 23 ? " seat remains." : " seats remain.");
    }
    paint();
  }
  get<HTMLButtonElement>("#book-seats").onclick = book;
  field.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      book();
    }
  });
  get<HTMLButtonElement>("#reset-seats").onclick = () => {
    occupied = new Set(initialBookedSeats);
    field.value = "";
    status.textContent = "Plan reset. 22 seats available.";
    paint();
  };
  paint();
}
function clustering() {
  const points = seededCloud();
  let centres = initialCentres(),
    iteration = 0;
  const step = get<HTMLButtonElement>("#step-cluster"),
    message = get("#cluster-state");
  function render() {
    get<SVGSVGElement>("#cloud").innerHTML = cloudPlot(points, centres);
    get("#iteration").textContent = String(iteration);
    get("#inertia").textContent = clusterError(points, centres).toFixed(0);
  }
  step.onclick = () => {
    const next = clusterStep(points, centres),
      stable = next.every(
        (p, i) => Math.hypot(p.x - centres[i].x, p.y - centres[i].y) < 1e-8,
      );
    centres = next;
    iteration++;
    render();
    step.disabled = stable;
    message.textContent = stable
      ? "Converged. All three centroids stayed in place."
      : "Centroids updated. Compare the new squared error.";
  };
  get<HTMLButtonElement>("#reset-cluster").onclick = () => {
    centres = initialCentres();
    iteration = 0;
    step.disabled = false;
    message.textContent = "Initial centroids restored.";
    render();
  };
}
export function mountDemo(id: string) {
  switch (id) {
    case "geometry-engine":
      lines();
      void import("./hull.ts").then((m) => m.mountHull());
      break;
    case "eventy":
      seats();
      break;
    case "data-mining":
      clustering();
      break;
  }
}
