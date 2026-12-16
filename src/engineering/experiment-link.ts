/** Keep language switches and refreshes on the visible experiment. A shared
 * link includes only the experiment, even when the visitor arrived with tags. */
export function experimentLink(
  anchor: HTMLAnchorElement,
  parameters: Record<string, string>,
  sync: boolean,
) {
  const link = new URL(location.pathname, location.origin);
  link.search = new URLSearchParams(parameters).toString();
  anchor.href = link.href;
  if (!sync) return;
  const live = new URL(location.href);
  for (const [name, value] of link.searchParams)
    live.searchParams.set(name, value);
  updateLocation(live);
}

export function updateLocation(live: URL) {
  if (live.href === location.href) return;
  try {
    history.replaceState(history.state, "", live);
  } catch (error) {
    // Some browsers rate-limit history writes during a long slider drag.
    // The dedicated permalink above still follows every frame.
    if (!(error instanceof DOMException && error.name === "SecurityError"))
      throw error;
  }
}
