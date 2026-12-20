import "./app.ts";
import { prepareToolText } from "./localize.ts";
import { mountReading } from "./reading.ts";
import { mountProjectIndex } from "./editorial.ts";
import { mountAboutReveal, mountPortrait } from "./about-reveal.ts";

const gallery = mountProjectIndex();
mountPortrait();
mountAboutReveal();
mountReading(gallery.rows, gallery.select);

// The server renders every study. Only fetch the interactive controls for
// the chapter the reader is about to open, including direct links.
const chapters: Record<string, () => Promise<() => void>> = {
  bench: async () =>
    (await import("./engineering/home-client.ts")).mountHomeBench,
  map: async () => (await import("./atlas-client.ts")).mountAtlas,
  lab: async () => {
    const [camera, lab, print] = await Promise.all([
      import("./portrait.ts"),
      import("./lab.ts"),
      import("./turn-print.ts"),
    ]);
    return () => {
      camera.mountCamera();
      lab.mountLab();
      print.mountPrint();
    };
  },
};

for (const chapter of document.querySelectorAll<HTMLDetailsElement>(
  "[data-notebook]",
)) {
  const load = chapters[chapter.dataset.notebook!];
  const summary = chapter.querySelector("summary")!;
  // A fast tap on a deep link must not reach an unbound control. The static
  // study links remain available if a module cannot load.
  const controls = chapter.querySelectorAll<HTMLElement>(
    ".lab-tabs, .lab-controls, [data-home-study], [data-home-option], [data-strip-step]",
  );
  for (const control of controls) control.inert = true;
  let pending: Promise<(() => void) | null> | undefined;
  function prepare() {
    return (pending ??= Promise.all([load(), prepareToolText()])
      .then(([mount]) => mount)
      .catch(() => {
        pending = undefined;
        return null;
      }));
  }
  async function enhance() {
    if (!chapter.open || chapter.hasAttribute("aria-busy")) return;
    chapter.setAttribute("aria-busy", "true");
    const mount = await prepare();
    chapter.removeAttribute("aria-busy");
    if (!chapter.open) return;
    for (const control of controls) {
      control.inert = false;
      if (!control.matches("a")) control.hidden = !mount;
    }
    if (!mount) return;
    chapter.removeEventListener("toggle", enhance);
    mount();
  }
  summary.addEventListener("pointerdown", prepare, { once: true });
  summary.addEventListener("focus", prepare, { once: true });
  chapter.addEventListener("toggle", enhance);
  void enhance();
}

// Some embedded browsers don't expand a closed ancestor on fragment navigation.
function revealFragment() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.closest("[data-notebook]")) return;
  const closed: HTMLDetailsElement[] = [];
  for (let node = target.parentElement; node; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement && !node.open) closed.push(node);
  }
  if (!closed.length) return;
  for (const chapter of closed.reverse()) chapter.open = true;
  target.scrollIntoView({ block: "start", behavior: "instant" });
}
window.addEventListener("hashchange", revealFragment);
window.addEventListener("pageshow", revealFragment);
revealFragment();
