import { all, get } from "./dom.ts";
import { localizedReading, readingLanguage } from "./language.ts";
import { expectedRecords } from "./domain.ts";
import { recordChart, torus } from "./figures.ts";
export function mountLab(): void {
  const panel = get("#lab-description"),
    controls = get("#lab-controls"),
    plot = get<SVGSVGElement>("#lab-plot");
  const projectionText = panel.innerHTML,
    projectionControls = controls.innerHTML;
  let study = "projection",
    focal = 2.1,
    turn = -23,
    draws = 40,
    dimensions = 3;
  const recordsText = get<HTMLTemplateElement>(
    "#records-description",
  ).innerHTML;
  const printedPlot = get<HTMLImageElement>("#torus-poster");
  const reading = (value: string) => localizedReading(value, readingLanguage());
  function paint() {
    printedPlot.hidden = true;
    plot.removeAttribute("hidden");
    if (study === "projection") {
      get<HTMLOutputElement>("#focal-val").value = reading(focal.toFixed(1));
      get<HTMLOutputElement>("#turn-val").value = turn + "°";
      plot.setAttribute("viewBox", "0 0 520 285");
      plot.setAttribute(
        "aria-label",
        `Perspective wireframe, focal length ${reading(String(focal))}, rotation ${turn} degrees`,
      );
      plot.innerHTML = torus(focal, turn);
    } else {
      const unit = dimensions === 1 ? "dimension" : "dimensions";
      const expectation = reading(
        expectedRecords(draws, dimensions).toFixed(4),
      );
      get<HTMLOutputElement>("#draws-val").value = String(draws);
      get<HTMLOutputElement>("#dim-val").value = String(dimensions);
      plot.setAttribute("viewBox", "0 0 520 245");
      plot.setAttribute(
        "aria-label",
        `Expected number of simultaneous records after ${draws} draws in ${dimensions} ${unit} is ${expectation}`,
      );
      plot.innerHTML = recordChart(draws, dimensions);
      get("#plot-name").textContent = "Expected records · " + expectation;
    }
  }
  let frame = 0;
  function schedule() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
  }
  function bind() {
    if (study === "projection") {
      const a = get<HTMLInputElement>("#focal"),
        b = get<HTMLInputElement>("#turn");
      a.value = String(focal);
      b.value = String(turn);
      a.oninput = () => {
        focal = Number(a.value);
        schedule();
      };
      b.oninput = () => {
        turn = Number(b.value);
        schedule();
      };
    } else {
      const a = get<HTMLInputElement>("#draws"),
        b = get<HTMLInputElement>("#dimensions");
      a.value = String(draws);
      b.value = String(dimensions);
      a.oninput = () => {
        draws = Number(a.value);
        schedule();
      };
      b.oninput = () => {
        dimensions = Number(b.value);
        schedule();
      };
    }
  }
  bind();
  all<HTMLButtonElement>("[data-study]").forEach((button) =>
    button.addEventListener("click", () => {
      if (button.dataset.study === study) return;
      study = button.dataset.study!;
      all<HTMLButtonElement>("[data-study]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      const projection = study === "projection";
      panel.innerHTML = projection ? projectionText : recordsText;
      controls.innerHTML = projection
        ? projectionControls
        : `<label for="draws">Draws <output id="draws-val">40</output><input type="range" id="draws" min="2" max="140" value="40" step="1"></label><label for="dimensions">Dimensions <output id="dim-val">3</output><input type="range" id="dimensions" min="1" max="6" value="3" step="1"></label>`;
      get("#proof-projection").hidden = !projection;
      get("#proof-records").hidden = projection;
      get("#plot-name").textContent = projection
        ? "Perspective projection"
        : "Expected records";
      bind();
      paint();
    }),
  );
}
