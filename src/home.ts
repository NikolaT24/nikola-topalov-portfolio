import "./app.ts";
import { mountAtlas } from "./atlas-client.ts";
import { mountReading } from "./reading.ts";
import { mountProjectIndex } from "./editorial.ts";
import { mountAboutReveal } from "./about-reveal.ts";
import { mountCamera, mountPortrait } from "./portrait.ts";
import { mountPrint } from "./turn-print.ts";
import { mountHomeBench } from "./engineering/home-client.ts";
import { mountLab } from "./lab.ts";

const gallery = mountProjectIndex();
mountPortrait();
mountAboutReveal();
mountReading(gallery.rows, gallery.select);

const mounts: Record<string, () => void> = {
  bench: mountHomeBench,
  map: mountAtlas,
  lab: () => {
    mountCamera();
    mountLab();
    mountPrint();
  },
};

// Native disclosures also expose the printed studies when scripts are disabled.
for (const chapter of document.querySelectorAll<HTMLDetailsElement>(
  "[data-notebook]",
)) {
  let initialized = false;
  function enhance() {
    if (!chapter.open || initialized) return;
    mounts[chapter.dataset.notebook!]();
    initialized = true;
  }
  chapter.addEventListener("toggle", enhance);
  enhance();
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
