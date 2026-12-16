import { inline } from "./math.mjs";
import { hullStart, hullDrawing, hullReadout } from "../src/hull.ts";
export function hullPanel() {
  return `<details class="hull-panel"><summary>Try the convex hull algorithm</summary><p>Which points determine the boundary? Add one inside the polygon, then one outside. The monotone-chain algorithm sorts the points and keeps the extreme left turns along the upper and lower boundaries.</p>
   <div class="demo-layout"><div class="demo-instrument"><div class="instrument-head">Convex hull<span>${inline`O(n\log n)`}</span></div><svg id="hull-plot" viewBox="0 0 480 240" role="img" aria-label="Convex hull of eight points">${hullDrawing(hullStart)}</svg><div id="hull-result" role="status" class="instrument-caption">${hullReadout(hullStart)}</div></div>
   <div class="demo-controls js-only"><form id="hull-form"><div class="point-fields"><label for="hull-x">x coordinate<input id="hull-x" type="number" step=".1" value="9" min="0" max="10" required></label><label for="hull-y">y coordinate<input id="hull-y" type="number" step=".1" value="9" min="0" max="10" required></label></div><button class="button primary" type="submit">Add point</button></form>
   <div class="actions"><button id="hull-undo" class="button secondary">Remove last</button><button id="hull-reset" class="quiet">Reset points</button></div><p>You can also click the plotting area to add a point.</p></div></div></details>`;
}
