import { all, get } from "./dom.ts";
import { spreadQuery } from "./editorial.ts";

const unit = (value: number) => Math.min(1, Math.max(0, value));

/** Map the native scroll position to the illustrations. Cache document
 * coordinates so a scroll frame never has to measure moving content. */
export function mountReading(
  rows: HTMLElement[],
  select: (row: HTMLElement) => void,
): void {
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const spread = matchMedia(spreadQuery);
  const plate = get("#about-reveal");
  const cover = get("#overview");
  const contact = get("#contact");
  const list = get(".index-rows");
  const print = get("#feature-link");
  const mast = get(".mast");
  const stops = all("#profile .timeline li");
  const bounds = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    return { element, top: rect.top + scrollY, height: rect.height };
  };
  let projects: ReturnType<typeof bounds>[] = [];
  let milestones: ReturnType<typeof bounds>[] = [];
  let coverHeight = 1;
  let headHeight = 0;
  let dateOffset = 0;
  let pageHeight = 0;
  let contactHeight = 0;
  let width = innerWidth;
  let viewport = innerHeight;
  let pageEnd = 0;
  let closing = 1;
  let frame = 0;
  let dirty = true;
  let lastScroll = NaN;
  let timelineStart = 0;
  let timelineVisible = false;

  function viewportChanged() {
    viewport = innerHeight;
    pageEnd = pageHeight - viewport;
    closing = Math.max(1, Math.min(viewport, contactHeight));
    timelineStart = Math.min(
      (milestones[0]?.top ?? Infinity) - viewport,
      pageEnd - closing,
    );
  }
  function measure() {
    width = innerWidth;
    coverHeight = Math.max(1, cover.offsetHeight);
    headHeight = mast.offsetHeight;
    dateOffset =
      parseFloat(getComputedStyle(get(".timeline-date"), "::before").top) || 0;
    pageHeight = document.documentElement.scrollHeight;
    contactHeight = contact.offsetHeight;
    projects = spread.matches
      ? rows.filter((row) => !row.hidden).map(bounds)
      : [];
    milestones = stops.map(bounds);
    viewportChanged();
    dirty = false;
  }

  function progress(node: HTMLElement, key: string, value: number) {
    const next = unit(value).toFixed(4);
    if (node.style.getPropertyValue(key) !== next)
      node.style.setProperty(key, next);
  }

  function render() {
    frame = 0;
    if (!motion.matches) return;
    const reflow = dirty;
    if (reflow) measure();
    const y = scrollY;
    if (
      spread.matches &&
      (reflow || y < coverHeight || lastScroll < coverHeight)
    )
      progress(plate, "--unwind", y / coverHeight);
    // Avoid work on the timeline and footer during desktop project browsing.
    const visible = y >= timelineStart;
    if (reflow || visible || timelineVisible) {
      timelineVisible = visible;
      progress(contact, "--return", 1 - (pageEnd - y) / closing);

      // Advance the rule from one date to the next before it reaches eye level.
      const pen = y + viewport * 0.62;
      for (const { element, top, height } of milestones) {
        const travel = pen - top - dateOffset;
        progress(element, "--trace", travel / Math.max(1, height));
        const ink = travel >= 0 ? "true" : "false";
        if (element.dataset.inked !== ink) element.dataset.inked = ink;
      }
    }

    // Pointer movement and Tab select directly. A resize or caption reflow
    // must not steal that choice, or change the destination mid-click.
    if (lastScroll === y) return;
    lastScroll = y;
    const focused = document.activeElement;
    if (!projects.length || print.matches(":active") || focused === print)
      return;
    // A programmatic focus after a pointer click need not match :focus-visible.
    // The browser may scroll the target into view after its focusin event.
    if (focused && list.contains(focused)) {
      const current = projects.find(({ element }) => element.contains(focused));
      if (
        current &&
        current.top + current.height > y + headHeight &&
        current.top < y + viewport
      ) {
        select(current.element);
        return;
      }
    }
    const line = y + Math.min(viewport * 0.4, 390);
    const first = projects[0],
      last = projects[projects.length - 1];
    if (y + viewport < first.top || y > last.top + last.height) return;
    const active = projects.find(({ top, height }) => top + height > line);
    select((active ?? last).element);
  }
  function queue() {
    if (frame || !motion.matches) return;
    // Render once when scrolling back above the timeline to reset the ink.
    if (
      !spread.matches &&
      !dirty &&
      !timelineVisible &&
      scrollY < timelineStart
    )
      return;
    frame = requestAnimationFrame(render);
  }
  const observed = typeof ResizeObserver === "function";
  function resizeViewport() {
    if (!observed || innerWidth !== width) return resize();
    viewportChanged();
    // A mobile toolbar can change height several times during a single swipe.
    queue();
  }
  function resize() {
    dirty = true;
    queue();
  }
  function reset() {
    lastScroll = NaN;
    if (!spread.matches || !motion.matches)
      plate.style.removeProperty("--unwind");
    if (motion.matches) {
      resize();
      return;
    }
    contact.style.removeProperty("--return");
    for (const stop of stops) {
      stop.style.removeProperty("--trace");
      stop.removeAttribute("data-inked");
    }
  }

  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", resizeViewport, { passive: true });
  window.addEventListener("pageshow", reset);
  get(".filters").addEventListener("click", resize);
  if (observed) {
    const observer = new ResizeObserver(resize);
    for (const item of [document.body, cover, list, ...rows, ...stops, contact])
      observer.observe(item);
  } else {
    document.addEventListener("toggle", resize, true);
    document.fonts?.ready.then(resize);
  }
  for (const query of [motion, spread]) {
    if (query.addEventListener) query.addEventListener("change", reset);
    else query.addListener?.(reset);
  }
  reset();
}
