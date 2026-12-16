/** Normal anchors work without scripts; enhanced links retain in-page experiments and fragments. */
export function mountLanguageMenu() {
  const menu = document.querySelector<HTMLDetailsElement>(".language-menu");
  if (!menu) return;
  const links = Array.from(
    menu.querySelectorAll<HTMLAnchorElement>("a[hreflang]"),
  );
  function updateTargets() {
    for (const link of links) {
      const target = new URL(link.href);
      target.search = location.search;
      target.hash = location.hash;
      if (target.href !== link.href) link.href = target.href;
    }
  }
  menu.addEventListener("toggle", () => {
    if (menu.open) updateTargets();
  });
  // Assistive activation can dispatch a click before focus, toggle or hashchange.
  menu.addEventListener("click", (event) => {
    updateTargets();
    if (
      event.button !== 0 ||
      event.altKey ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (
      event.target instanceof Element &&
      event.target.closest('a[aria-current="true"]')
    ) {
      event.preventDefault();
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
  menu.addEventListener("pointerdown", updateTargets);
  menu.addEventListener("focusin", updateTargets);
  window.addEventListener("hashchange", updateTargets);
  window.addEventListener("pageshow", updateTargets);
  document.addEventListener("click", (e) => {
    if (menu.open && e.target instanceof Node && !menu.contains(e.target))
      menu.open = false;
  });
  document.addEventListener("focusin", (e) => {
    if (menu.open && e.target instanceof Node && !menu.contains(e.target))
      menu.open = false;
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
}
