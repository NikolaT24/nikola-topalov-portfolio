import { all, get } from "../dom.ts";
import { studies, homeBoard, versionStudy, type Study } from "./views.ts";
import { ordinary } from "./precision.ts";

export function studyLink(study: Study, option: number) {
  const { href } = studies[study];
  if (option !== 1) return href;
  if (study === "race") return href + "?policy=cas";
  if (study === "precision")
    return href + "?points=" + ordinary.flat().join(",");
  return versionStudy.href;
}

export function mountHomeBench() {
  let current: Study = "race",
    option = 0,
    revision = 0;
  const choices = all<HTMLButtonElement>("[data-home-option]");
  const links = all<HTMLAnchorElement>("[data-home-study]");
  const display = get("#home-readout");
  const announcement = get("#home-announce");
  display.innerHTML = homeBoard(current, option);

  async function update() {
    const version = ++revision;
    const study = studies[current];
    const data =
      current === "structures" && option === 1 ? versionStudy : study;
    get("#bench-title").textContent = data.title;
    get("#bench-italic").textContent = data.italic;
    get("#bench-copy").textContent = data.description;
    const deep = get<HTMLAnchorElement>("#bench-deep");
    deep.textContent = data.link;
    deep.href = studyLink(current, option);
    get("#bench-file").textContent = data.file;
    choices.forEach((button, index) => {
      button.textContent = study.options[index];
      button.setAttribute("aria-pressed", String(index === option));
    });
    links.forEach((link) => {
      if (link.dataset.homeStudy === current)
        link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    announcement.textContent = "";
    display.removeAttribute("aria-busy");
    if (current === "structures") {
      display.textContent = "Loading trace…";
      display.setAttribute("aria-busy", "true");
      try {
        const { structurePreview } = await import("./structure-preview.ts");
        if (version !== revision) return;
        display.innerHTML = structurePreview(option === 1);
      } catch {
        if (version !== revision) return;
        display.textContent =
          "Open the data structures lab to read the worked trace.";
      } finally {
        if (version === revision) display.removeAttribute("aria-busy");
      }
    } else display.innerHTML = homeBoard(current, option);
    // Read the same localized labels sighted visitors see, after the DOM update.
    queueMicrotask(() => {
      if (version !== revision) return;
      const label = choices[option].textContent?.trim() || "";
      announcement.textContent =
        label + ". " + (display.innerText || "").replace(/\s+/g, " ").trim();
    });
  }
  links.forEach((link) =>
    link.addEventListener("click", (event) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      event.preventDefault();
      current = link.dataset.homeStudy as Study;
      option = 0;
      void update();
    }),
  );
  choices.forEach((choice, index) =>
    choice.addEventListener("click", () => {
      option = index;
      void update();
    }),
  );
}
