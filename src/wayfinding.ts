import { all } from "./dom.ts";

/**
 * Let the browser own fragment navigation, scroll restoration and history.
 * Keep the visual location and keyboard reading position in step with it.
 */
export function mountWayfinding(): void {
  const home = document.body.classList.contains("folio-home");
  const links = all<HTMLAnchorElement>(
    home ? "a[data-nav]" : '.chapter-nav a[href^="#"]',
  );
  const destinations = new Map<Element, HTMLAnchorElement[]>();
  for (const link of links) {
    const target = document.getElementById(link.hash.slice(1));
    if (!target) continue;
    const siblings = destinations.get(target) ?? [];
    siblings.push(link);
    destinations.set(target, siblings);
    target.setAttribute("tabindex", "-1");
  }
  document.querySelector("main")?.setAttribute("tabindex", "-1");
  if (!destinations.size) return;

  // The address bar changes the viewport height as the reader scrolls.
  // Keep the document geometry independent of that moving viewport.
  let offsets: { target: Element; top: number; inset: number }[] = [];
  let pageHeight = Infinity;
  let previous: Element | undefined;
  let width = window.innerWidth;
  let height = innerHeight;
  const contact = document.getElementById("contact") ?? undefined;
  function update(): void {
    const y = window.scrollY;
    const probe = Math.min(height * 0.3, 210);
    const active =
      home && y + height >= pageHeight - 2
        ? contact
        : offsets.find(({ top, inset }) => top - Math.max(probe, inset) <= y)
            ?.target;
    if (active === previous) return;
    if (previous)
      for (const link of destinations.get(previous) ?? [])
        link.removeAttribute("aria-current");
    if (active)
      for (const link of destinations.get(active) ?? [])
        link.setAttribute("aria-current", "location");
    previous = active;
  }
  function measure(): void {
    width = window.innerWidth;
    height = innerHeight;
    const y = window.scrollY;
    // On short screens account for the sticky header and the section margin.
    const padding =
      parseFloat(
        window.getComputedStyle(document.documentElement).scrollPaddingTop,
      ) || 0;
    offsets = Array.from(destinations.keys(), (target) => ({
      target,
      top: target.getBoundingClientRect().top + y,
      inset:
        padding +
        (parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0) +
        1,
    })).sort((a, b) => b.top - a.top);
    pageHeight = document.documentElement.scrollHeight;
    update();
  }
  const observed = typeof ResizeObserver === "function";
  function resize() {
    if (!observed || width !== window.innerWidth) return measure();
    height = innerHeight;
    update();
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pageshow", measure);
  if (observed) {
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    for (const target of destinations.keys()) observer.observe(target);
  } else document.addEventListener("toggle", measure, true);
  measure();
}
