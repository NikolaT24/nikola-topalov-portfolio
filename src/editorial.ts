import { all, get } from "./dom.ts";

/** Each row remains a normal case-study link. Its focus or pointer selects the illustrated preview. */
export function mountProjectIndex(): void {
  const panel = get("#work");
  const rows = all<HTMLElement>("[data-work-row]", panel);
  const pictures = all<HTMLImageElement>("[data-work-art]", panel);
  const filters = all<HTMLButtonElement>("[data-filter]", panel);
  const coverLink = get<HTMLAnchorElement>("#feature-link", panel);
  const caption = get("#feature-caption", panel);
  const featureTitle = get("#feature-title", panel);
  let current = "";

  function select(row: HTMLElement): void {
    const id = row.dataset.workRow!;
    if (id === current || row.hidden) return;
    current = id;
    for (const other of rows)
      other.toggleAttribute("data-current", other === row);
    for (const picture of pictures) {
      const selected = picture.dataset.workArt === id;
      picture.toggleAttribute("data-current", selected);
      if (selected) {
        featureTitle.textContent = picture.dataset.title!;
        caption.textContent = picture.dataset.caption!;
      }
    }
    const link = get<HTMLAnchorElement>("h3 a", row);
    coverLink.href = link.href;
    coverLink.setAttribute(
      "aria-label",
      "Open the " + link.textContent?.trim() + " case study",
    );
  }
  for (const row of rows) {
    row.addEventListener("pointermove", (event) => {
      // Focusing a link may scroll another row under a stationary mouse.
      if (event.pointerType !== "touch" && (event.movementX || event.movementY))
        select(row);
    });
    row.addEventListener("focusin", () => select(row));
    row.addEventListener("pointerdown", () => select(row));
  }
  for (const control of filters)
    control.addEventListener("click", () => {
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
      get("#filter-status", panel).textContent =
        visible.length +
        (visible.length === 1 ? " project shown." : " projects shown.");
    });
  select(rows[0]);
  get(".filters", panel).hidden = false;
}

/** Start each entrance just before its content reaches the viewport. The static page is visible throughout. */
export function mountEntrances(): void {
  if (!("IntersectionObserver" in window)) return;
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
          document.visibilityState === "hidden" ||
          entry.boundingClientRect.top < innerHeight * 0.55 ||
          node.closest(":target") ||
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
    "[data-reveal], .index-row, .profile-section .bio, .timeline > li, .bench-intro h2, .lab-section .section-title, .map-section h2, .lab-chapter h2, .case-section h2, .contact-grid h2",
  )) {
    if (node.getBoundingClientRect().top >= innerHeight) observer.observe(node);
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
