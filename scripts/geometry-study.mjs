import { inline } from "./math.mjs";
import { hullStart, hullDrawing, hullReadout } from "../src/hull.ts";
// The case study covers the desktop client as well as the command-line library.
export function desktopCase(library) {
  return {
    ...library,
    tags: ["Java 17", "Swing", "Maven", "JUnit"],
    blurb:
      "I built a Java Swing app that draws the convex hull of a set of points. Add a point to see how the area, perimeter and centroid change, or try the browser version below.",
    testing:
      "All 48 JUnit tests pass. They cover degenerate hulls, decimal coordinates, invalid input and window resizing. A separate desktop test opens the packaged app and clicks the controls on JDK 17 and 21.",
    demoNote:
      "Try the same eight points in the browser. The TypeScript demo shows the hull area. Below it, you can explore how two lines intersect.",
    stages: library.stages.map((stage) =>
      stage[0] === "GeometryEngine"
        ? [
            "GeometryEngine",
            "The desktop app and the command-line calculator share the same hull algorithm. The canvas can also display an empty grid, one point or a line segment.",
          ]
        : stage,
    ),
  };
}

export function hullPanel() {
  return `<details class="hull-panel" open><summary>Try the convex hull algorithm</summary><p>Add a point inside the polygon or on an edge. The area stays at 45.00. Now add (9, 9). The area increases to 52.50, even though the hull still has six vertices.</p>
   <div class="demo-layout"><div class="demo-instrument"><div class="instrument-head">Convex hull<span>${inline`O(n\log n)`}</span></div><svg id="hull-plot" viewBox="0 0 460 460" role="img" aria-label="Convex hull of eight points">${hullDrawing(hullStart)}</svg><div id="hull-result" role="status" class="instrument-caption">${hullReadout(hullStart)}</div></div>
   <div class="demo-controls js-only"><p>Click or tap the grid, or enter coordinates from 0 to 10 in steps of 0.1.</p><form id="hull-form"><div class="point-fields"><label for="hull-x">x coordinate<input id="hull-x" type="number" inputmode="decimal" step=".1" value="9" min="0" max="10" required></label><label for="hull-y">y coordinate<input id="hull-y" type="number" inputmode="decimal" step=".1" value="9" min="0" max="10" required></label></div><button class="button primary" type="submit">Add point</button></form>
   <div class="hull-actions"><button type="button" id="hull-undo" class="button secondary">Remove last</button><button type="button" id="hull-clear" class="button secondary">Remove all points</button></div><button type="button" id="hull-reset" class="quiet">Reset points</button></div></div></details>`;
}

export function geometryDesktop() {
  return `<section class="case-section" id="java-canvas" aria-labelledby="java-canvas-title">
    <p class="eyebrow"><span></span>Java Swing</p>
    <h2 id="java-canvas-title">Geometry Lab for desktop</h2>
    <div class="case-story">
      <article>
        <p>Click the grid to place a point. The Java app redraws the hull and updates the area, perimeter and centroid. Clear the grid to build your own polygon.</p>
        <p>Unzip the project and run these commands from the folder containing pom.xml. Use JDK 17 or 21 and Maven 3.9.</p>
        <pre class="source-code"><code>mvn clean verify
java -jar target/geometry-lab-1.0.0.jar --gui</code></pre>
        <a class="text-link" href="/downloads/geometry-engine.zip" download>Download the Java app and tests (ZIP)</a>
      </article>
      <figure><a href="/media/geometry-canvas.png" aria-label="View the Java canvas at full size"><img src="/media/geometry-canvas.png" width="954" height="684" loading="lazy" decoding="async" alt="Geometry Lab showing eight points and a six-vertex hull with an area of 45 square units"></a></figure>
    </div>
  </section>`;
}
