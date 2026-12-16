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

  // Section layout changes only on reflow. Scrolling compares cached positions.
  let offsets: { target: Element; start: number }[] = [];
  let end = Infinity;
  let previous: Element | undefined;
  function update(): void {
    const active =
      home && window.scrollY >= end - 2
        ? (document.getElementById("contact") ?? undefined)
        : offsets.find((entry) => entry.start <= window.scrollY)?.target;
    if (active === previous) return;
    previous = active;
    for (const [target, group] of destinations) {
      for (const link of group) {
        if (target === active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
  }
  function measure(): void {
    const y = window.scrollY;
    const probe = Math.min(innerHeight * 0.3, 210);
    // On short screens a fragment can land below the probe because the browser
    // reserves both the sticky header's padding and the section's scroll margin.
    const padding =
      parseFloat(
        window.getComputedStyle(document.documentElement).scrollPaddingTop,
      ) || 0;
    offsets = Array.from(destinations.keys(), (target) => {
      const margin =
        parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
      const top = target.getBoundingClientRect().top + y;
      return { target, start: top - Math.max(probe, padding + margin + 1) };
    }).sort((a, b) => b.start - a.start);
    end = document.documentElement.scrollHeight - innerHeight;
    update();
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", measure, { passive: true });
  window.addEventListener("pageshow", measure);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    for (const target of destinations.keys()) observer.observe(target);
  } else document.addEventListener("toggle", measure, true);
  measure();
}
