import {
  initialRoute,
  routes,
  routesFor,
  stationIds,
  stations,
} from "../src/atlas.ts";
import { escape } from "./layout.mjs";

const defaultStation = initialRoute.initial;
const point = (id) => [stations[id].x * 10, stations[id].y * 4];

// A horizontal lead-in and a 45° diagonal make route mergers visible at shared stations.
function segment(a, b) {
  const [x1, y1] = point(a),
    [x2, y2] = point(b);
  const mid = (x1 + x2) / 2,
    bend = Math.abs(y2 - y1) / 2;
  return `M${x1} ${y1}H${mid - bend}L${mid + bend} ${y2}H${x2}`;
}

function routePaths() {
  const bridges = [
    ["cpp", "pointers"],
    ["traversal", "algorithms"],
  ];
  return (
    `<g class="atlas-transfers">${bridges.map(([a, b]) => `<path d="M${point(a).join(" ")}L${point(b).join(" ")}"/>`).join("")}</g>` +
    [...routes.slice(1), initialRoute]
      .map((route) => {
        const d = route.stops
          .slice(1)
          .map((id, i) => segment(route.stops[i], id))
          .join("");
        return `<path class="atlas-track" data-track="${route.id}" data-lit="${route === initialRoute}" stroke="${route.color}" d="${d}"/>`;
      })
      .join("")
  );
}

// Station positions are shared by all three homepages and cache with the map styles.
export function stationStyles() {
  return stationIds
    .map((id) => {
      const { x, y } = stations[id];
      const color = routesFor(id)[0].color;
      const order = initialRoute.stops.indexOf(id);
      return `.atlas-node[data-concept="${id}"]{--gx:${x}%;--gy:${y}%;--line-color:${color};--station-order:${order}}`;
    })
    .join("\n");
}

function inspector() {
  const s = stations[defaultStation];
  return `<div id="concept-detail" class="atlas-inspector"><div><p class="atlas-kind" data-station-kind>${s.kind}</p><h3>${s.label}</h3></div><p data-station-detail>${escape(s.detail)}</p><a class="atlas-evidence" href="${escape(s.href)}">${s.link}</a></div>`;
}

export function graph() {
  return `<section id="map" class="map-section atlas-section" aria-labelledby="atlas-title"><div class="wrap">
  <div class="atlas-heading"><h2 id="atlas-title">Technical map</h2><p>Choose a topic to see how I used it, then open the code, experiment or working client.</p></div>
  <div class="atlas-instrument" data-atlas hidden style="--route-color:${initialRoute.color}">
  <div class="atlas-switchboard" role="group" aria-label="Engineering routes">${routes.map((r) => `<button type="button" data-route="${r.id}" style="--route-ink:${r.color}" aria-pressed="${r === initialRoute}"><span class="atlas-swatch" aria-hidden="true"></span>${r.label}</button>`).join("")}</div>
  <span id="atlas-keys" class="sr">Use left and right arrow keys to follow a route. Use up and down arrow keys to change routes. Tab moves to the selected topic’s evidence link.</span><div class="atlas-view">
    <label class="atlas-mobile-switch"><input type="checkbox" data-map-mode> Show full diagram</label>
    <div class="atlas-scroll" tabindex="-1"><div class="atlas-plot" role="group" aria-label="Technical knowledge graph" aria-describedby="atlas-keys">
    <svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">${routePaths()}</svg>
    </div></div>
  </div>
  ${inspector()}<p class="sr" role="status" data-station-announcement></p></div>
  <div class="atlas-directory">${routes.map((r) => `<section><h3>${r.label}</h3><ul>${r.stops.map((id) => `<li><a data-concept="${id}" href="${escape(stations[id].href)}">${stations[id].label}</a></li>`).join("")}</ul></section>`).join("")}</div>
  </div></section>`;
}
