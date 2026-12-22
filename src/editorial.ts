import { printCaptions } from "./print-captions.ts";
import { translateText } from "./localize.ts";
import { all, get, versionText } from "./dom.ts";

export const spreadQuery = "(min-width: 841px) and (hover: hover)";

/** Each row remains a normal case-study link. Its focus or pointer selects the illustrated preview. */
export function mountProjectIndex() {
  const panel = get("#work");
  const rows = all<HTMLElement>("[data-work-row]", panel);
  const pictures = all<HTMLImageElement>("[data-work-art]", panel);
  const filters = all<HTMLButtonElement>("[data-filter]", panel);
  const coverLink = get<HTMLAnchorElement>("#feature-link", panel);
  // Only the first desktop preview is visible without JavaScript. Reuse
  // each card's localized image URL for the other interactive previews.
  for (const row of rows.slice(1)) {
    const source = get<HTMLImageElement>(".index-thumb", row);
    const picture = source.cloneNode(false) as HTMLImageElement;
    picture.className = "index-art";
    picture.dataset.workArt = row.dataset.workRow!;
    pictures.push(picture);
    coverLink.append(picture);
  }
  const caption = get("#feature-caption", panel);
  const featureTitle = get("#feature-title", panel);
  const feature = get(".index-feature", panel);
  feature.dataset.indexed = "";
  let current = "";

  function updateMarker() {
    const visible = rows.filter((row) => !row.hidden);
    const index = visible.findIndex((row) => row.dataset.workRow === current);
    feature.style.setProperty("--print-count", String(visible.length));
    feature.style.setProperty("--print-index", String(index));
  }

  function select(row: HTMLElement): void {
    const id = row.dataset.workRow!;
    if (id === current || row.hidden) return;
    current = id;
    updateMarker();
    for (const other of rows)
      other.toggleAttribute("data-current", other === row);
    for (const picture of pictures) {
      const selected = picture.dataset.workArt === id;
      picture.toggleAttribute("data-current", selected);
      if (selected) {
        const [title, description] = printCaptions[id];
        featureTitle.textContent = translateText(title);
        versionText(caption, translateText(description));
      }
    }
    const link = get<HTMLAnchorElement>("h3 a", row);
    coverLink.href = link.href;
    coverLink.setAttribute(
      "aria-label",
      "Open the " + link.textContent?.trim() + " case study",
    );
  }
  // A scroll frame queued before the pointer arrived may still be pending.
  // Resume automatic selection only after a new scroll, allowing for rounding.
  let pointerAt = NaN;
  function pointAt(row: HTMLElement) {
    pointerAt = window.scrollY;
    select(row);
  }
  function follow(row: HTMLElement) {
    if (Math.abs(window.scrollY - pointerAt) < 4) return;
    pointerAt = NaN;
    select(row);
  }

  for (const row of rows) {
    row.addEventListener("pointermove", (event) => {
      // Focusing a link may scroll another row under a stationary mouse.
      if (event.pointerType !== "touch" && (event.movementX || event.movementY))
        pointAt(row);
    });
    row.addEventListener("focusin", () => {
      pointerAt = NaN;
      select(row);
    });
    row.addEventListener("pointerdown", (event) => {
      // A finger touching a project usually starts a scroll, not a selection.
      if (event.pointerType !== "touch") pointAt(row);
    });
  }
  for (const control of filters)
    control.addEventListener("click", () => {
      pointerAt = NaN;
      const group = control.dataset.filter!;
      for (const item of filters)
        item.setAttribute("aria-pressed", String(item === control));
      const visible = rows.filter((row) => {
        row.hidden =
          group !== "all" &&
          !row.dataset.filterKind!.split(" ").includes(group);
        return !row.hidden;
      });
      const retained = visible.find((row) => row.dataset.workRow === current);
      if (!retained && visible[0]) select(visible[0]);
      else updateMarker();
      get("#filter-status", panel).textContent =
        visible.length +
        (visible.length === 1 ? " project shown." : " projects shown.");
    });
  select(rows[0]);
  get(".filters", panel).hidden = false;
  return { rows, select: follow };
}

/** Start each entrance just before its content reaches the viewport. The static page is visible throughout. */
export function mountEntrances(): void {
  if (!("IntersectionObserver" in window)) return;
  const spread = matchMedia(spreadQuery);
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target;
        observer.unobserve(node);
        // Keep deep links, focus changes and restored positions visually settled.
        if (
          preference.matches ||
          (!spread.matches && node.matches(".index-link")) ||
          document.visibilityState === "hidden" ||
          entry.boundingClientRect.top < innerHeight * 0.55 ||
          node.matches(":target") ||
          node.matches(":focus-within") ||
          node.querySelector(":target")
        )
          continue;
        node.classList.add("editorial-enter");
      }
    },
    { rootMargin: "0px 0px 20px 0px" },
  );
  for (const node of all(
    "[data-reveal], .index-link, .profile-section .bio, .profile-academic > li, .profile-evidence, #notebook-title, .notebook-row, .bench-intro h2, .lab-section .section-title, .map-section h2, .lab-chapter h2, .case-section h2, .contact-grid h2",
  )) {
    if (!spread.matches && node.matches(".index-link")) continue;
    // Nodes in a closed notebook have no box until the reader opens it.
    if (
      !node.getClientRects().length ||
      node.getBoundingClientRect().top >= innerHeight
    )
      observer.observe(node);
  }
  // Clear the one-shot class so toggling motion preferences cannot replay visited sections.
  function clearEntrance(event: AnimationEvent): void {
    if (
      event.animationName === "editorial-arrive" &&
      event.target instanceof Element
    )
      event.target.classList.remove("editorial-enter");
  }
  document.addEventListener("animationend", clearEntrance);
  document.addEventListener("animationcancel", clearEntrance);
}
