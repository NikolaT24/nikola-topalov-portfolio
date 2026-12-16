import { get } from "./dom.ts";
import type { Point } from "./domain.ts";
export const hullStart: ReadonlyArray<Point> = [
  { x: 1, y: 2 },
  { x: 2, y: 7 },
  { x: 4, y: 5 },
  { x: 5, y: 9 },
  { x: 6, y: 3 },
  { x: 8, y: 7 },
  { x: 9, y: 2 },
  { x: 5, y: 1 },
];
// The editor stores coordinates to one decimal place in [0, 10]. In tenths
// these are small integers, so determinants and shoelace sums are exact.
function coordinateScale(points: ReadonlyArray<Point>): number {
  const onGrid = (n: number) => n >= 0 && n <= 10 && Number.isInteger(n * 10);
  return points.every(({ x, y }) => onGrid(x) && onGrid(y)) ? 10 : 1;
}

export function convexHull(points: ReadonlyArray<Point>): Point[] {
  const scale = coordinateScale(points);
  function orientation(a: Point, b: Point, c: Point) {
    const x = a.x * scale;
    const y = a.y * scale;
    return (
      (b.x * scale - x) * (c.y * scale - y) -
      (b.y * scale - y) * (c.x * scale - x)
    );
  }
  const sorted = [...points]
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .filter(
      (p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y,
    );
  if (sorted.length < 3) return sorted;
  function chain(sequence: Point[]) {
    const stack: Point[] = [];
    for (const point of sequence) {
      while (
        stack.length >= 2 &&
        orientation(stack[stack.length - 2], stack[stack.length - 1], point) <=
          0
      )
        stack.pop();
      stack.push(point);
    }
    return stack.slice(0, -1);
  }
  return chain(sorted).concat(chain([...sorted].reverse()));
}
export function hullArea(polygon: Point[]): number {
  const scale = coordinateScale(polygon);
  const twiceArea = polygon.reduce((sum, p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const px = p.x * scale;
    const py = p.y * scale;
    const qx = q.x * scale;
    const qy = q.y * scale;
    return sum + px * qy - qx * py;
  }, 0);
  return Math.abs(twiceArea) / (2 * scale * scale);
}
export function hullDrawing(points: ReadonlyArray<Point>): string {
  const hull = convexHull(points),
    x = (n: number) => 40 + n * 40,
    y = (n: number) => 212 - n * 18.6;
  let grid = "";
  for (let n = 0; n <= 10; n++) grid += `M${x(n)} 26v186M40 ${y(n)}h400`;
  const vertices = hull.map((p) => x(p.x) + "," + y(p.y)).join(" ");
  return (
    `<path d="${grid}" fill="none" stroke="#42443a" stroke-width=".8"/><polygon points="${vertices}" fill="#f66c4830" stroke="#ff8057" stroke-width="2.1"/>` +
    points
      .map(
        (p) =>
          `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="4.3" fill="${hull.includes(p) ? "#ff8d63" : "#ddd8c9"}" stroke="#1b1b16" stroke-width="1"/>`,
      )
      .join("") +
    '<g fill="#c6c3b4" font-family="monospace" font-size="12"><text x="34" y="229">0</text><text x="430" y="229">10</text><text x="15" y="30">10</text></g>'
  );
}
export function hullReadout(points: ReadonlyArray<Point>): string {
  const hull = convexHull(points);
  // Half a square of side 0.1 has area 0.005. Keep that third digit when needed.
  const area = hullArea(hull)
    .toFixed(3)
    .replace(/(\.\d{2})0$/, "$1");
  const pointLabel = points.length === 1 ? "point" : "points";
  const vertexLabel = hull.length === 1 ? "vertex" : "vertices";
  return `${points.length} ${pointLabel} · ${hull.length} hull ${vertexLabel} · area ${area}`;
}

export function mountHull(): void {
  let points = [...hullStart];
  const chart = get<SVGSVGElement>("#hull-plot"),
    message = get("#hull-result"),
    undo = get<HTMLButtonElement>("#hull-undo");
  function paint(note = "") {
    chart.innerHTML = hullDrawing(points);
    const description = hullReadout(points);
    chart.setAttribute("aria-label", "Convex hull: " + description);
    message.textContent = note + description;
    undo.disabled = points.length === 0;
  }
  function add(x: number, y: number) {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      x > 10 ||
      y < 0 ||
      y > 10
    )
      return;
    const point = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    if (points.some((p) => p.x === point.x && p.y === point.y)) {
      paint("Duplicate ignored. ");
      return;
    }
    if (points.length >= 100) {
      paint("100-point limit. Remove a point to continue. ");
      return;
    }
    points.push(point);
    paint();
  }
  get<HTMLFormElement>("#hull-form").onsubmit = (e) => {
    e.preventDefault();
    add(
      get<HTMLInputElement>("#hull-x").valueAsNumber,
      get<HTMLInputElement>("#hull-y").valueAsNumber,
    );
  };
  chart.addEventListener("click", (event) => {
    const transform = chart.getScreenCTM();
    if (!transform) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      transform.inverse(),
    );
    add((p.x - 40) / 40, (212 - p.y) / 18.6);
  });
  undo.onclick = () => {
    points.pop();
    paint();
  };
  get<HTMLButtonElement>("#hull-reset").onclick = () => {
    points = [...hullStart];
    paint();
  };
  paint();
}
