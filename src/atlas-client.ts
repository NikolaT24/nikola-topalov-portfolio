import { updateLocation } from "./engineering/experiment-link.ts";
import { all, get } from "./dom.ts";
import {
  initialRoute,
  routes,
  routesFor,
  stationIds,
  stations,
  type StationId,
} from "./atlas.ts";

type Route = (typeof routes)[number];

export function mountAtlas() {
  const panel = get("[data-atlas]");
  if (!panel.hidden) return;
  const directory = get(".atlas-directory");
  const plot = get(".atlas-plot", panel);
  const buttons = stationIds.map((id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "atlas-node";
    button.dataset.concept = id;
    button.setAttribute("aria-controls", "concept-detail");

    const pin = document.createElement("span");
    pin.className =
      routesFor(id).length > 1 ? "atlas-pin transfer-pin" : "atlas-pin";
    pin.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.className = "atlas-label";
    // The fallback already contains the visitor’s localized station names.
    label.textContent = get(`[data-concept="${id}"]`, directory).textContent;
    button.append(pin, label);
    return button;
  });
  plot.append(...buttons);
  // Build controls only when the map opens. The directory doubles as the
  // localized text source and remains usable without client scripts.
  const headings = all("h3", directory);
  const routeButtons = routes.map((route, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.route = route.id;
    button.style.setProperty("--route-ink", route.color);
    button.textContent = headings[index].textContent;
    button.addEventListener("click", () => select(route, route.initial));
    return button;
  });
  get(".atlas-switchboard", panel).append(...routeButtons);
  const tracks = all<SVGPathElement>("[data-track]", panel);
  const inspector = get("#concept-detail", panel);
  const heading = get("h3", inspector);
  const kind = get("[data-station-kind]", inspector);
  const description = get("[data-station-detail]", inspector);
  const evidence = get<HTMLAnchorElement>("a", inspector);
  const announcement = get("[data-station-announcement]", panel);
  const mode = get<HTMLInputElement>("[data-map-mode]", panel);
  const scroller = get(".atlas-scroll", panel);
  let currentRoute: Route = initialRoute;
  let currentStation: StationId = initialRoute.initial;

  function select(
    route: Route,
    station: StationId,
    focus = false,
    updateUrl = true,
  ) {
    const next = stations[station];
    const stops: readonly StationId[] = route.stops;
    panel.style.setProperty("--route-color", route.color);
    for (const button of routeButtons)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.route === route.id),
      );
    for (const track of tracks) {
      const active = track.dataset.track === route.id;
      track.dataset.lit = String(active);
      if (active && route !== currentRoute)
        track.parentNode?.appendChild(track);
    }
    for (const button of buttons) {
      const id = button.dataset.concept as StationId;
      const order = stops.indexOf(id);
      button.style.setProperty("--station-order", String(order));
      button.dataset.onLine = String(order >= 0);
      button.toggleAttribute("data-start", order === 0);
      button.toggleAttribute("data-end", order === stops.length - 1);
      button.setAttribute("aria-pressed", String(id === station));
      button.tabIndex = id === station ? 0 : -1;
      if (id === station && focus) button.focus();
    }
    kind.textContent = next.kind;
    heading.textContent = next.label;
    description.textContent = next.detail;
    evidence.href = next.href;
    evidence.textContent = next.link;
    announcement.textContent = next.label + ". " + next.detail;
    currentRoute = route;
    currentStation = station;
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set("route", route.id);
      if (station === route.initial) url.searchParams.delete("topic");
      else url.searchParams.set("topic", station);
      url.hash = "map";
      updateLocation(url);
    }
  }

  function restoreRoute() {
    const params = new URLSearchParams(location.search);
    const route =
      routes.find((r) => r.id === params.get("route")) ?? initialRoute;
    const topic =
      route.stops.find((id) => id === params.get("topic")) ?? route.initial;
    select(route, topic, false, false);
  }

  for (const button of buttons) {
    const id = button.dataset.concept as StationId;
    button.addEventListener("click", () => {
      const lines = routesFor(id);
      select(lines.includes(currentRoute) ? currentRoute : lines[0], id);
    });
    button.addEventListener("keydown", (event) => {
      const stops: readonly StationId[] = currentRoute.stops;
      const index = stops.indexOf(currentStation);
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const target =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? stops.length - 1
              : Math.max(
                  0,
                  Math.min(
                    stops.length - 1,
                    index + (event.key === "ArrowRight" ? 1 : -1),
                  ),
                );
        select(currentRoute, stops[target], true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const route =
          routes[
            (routes.indexOf(currentRoute) +
              routes.length +
              (event.key === "ArrowDown" ? 1 : -1)) %
              routes.length
          ];
        const target = route.stops.reduce<StationId>(
          (closest, id) =>
            Math.abs(stations[id].x - stations[currentStation].x) <
            Math.abs(stations[closest].x - stations[currentStation].x)
              ? id
              : closest,
          route.stops[0],
        );
        select(route, target, true);
      }
    });
  }
  restoreRoute();
  window.addEventListener("popstate", restoreRoute);
  mode.addEventListener("change", () => {
    panel.classList.toggle("atlas-expanded", mode.checked);
    if (!mode.checked) scroller.scrollLeft = 0;
  });
  panel.hidden = false;
  directory.hidden = true;
}
