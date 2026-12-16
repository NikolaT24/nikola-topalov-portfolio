/** A loop has one size and exactly one destination, even in a shared link. */
export function readLoop(search: string) {
  const query = new URLSearchParams(search);
  const sizes = query.getAll("nodes");
  const entries = query.getAll("join");
  if (sizes.length !== 1 || entries.length !== 1 || !/^[3-9]$/.test(sizes[0]))
    return null;
  const size = Number(sizes[0]);
  const entry = entries[0];
  if (entry === "null") return { size, entry: null };
  if (!/^[0-8]$/.test(entry) || Number(entry) >= size) return null;
  return { size, entry: Number(entry) };
}

/** Reopening the exact same fragment fires neither a page load nor hashchange. */
export function onRepeatedLink(link: HTMLAnchorElement, restore: () => void) {
  link.addEventListener("click", (event) => {
    if (
      !event.defaultPrevented &&
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey &&
      link.href === location.href
    )
      restore();
  });
}
