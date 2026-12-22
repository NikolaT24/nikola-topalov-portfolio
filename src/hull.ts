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
// A square viewBox keeps angles and distances consistent with the Swing canvas.
const step = 40,
  left = 36,
  bottom = 424;
export function hullDrawing(points: ReadonlyArray<Point>): string {
  const hull = convexHull(points);
  const x = (n: number) => left + n * step;
  const y = (n: number) => bottom - n * step;
  let grid = "",
    ticks = "";
  for (let n = 0; n <= 10; n++) {
    grid += `M${x(n)} ${y(10)}V${bottom}M${left} ${y(n)}H${x(10)}`;
    ticks += `<text x="${x(n)}" y="448">${n}</text><text x="15" y="${y(n) + 5}">${n}</text>`;
  }
  const vertices = hull.map((p) => x(p.x) + "," + y(p.y)).join(" ");
  const shape =
    hull.length >= 3
      ? `<polygon points="${vertices}" fill="#63e2c123"/>`
      : hull.length === 2
        ? `<polyline points="${vertices}" fill="none"/>`
        : "";
  const markers = points.map((p) => {
    const style = hull.includes(p)
      ? 'fill="#152030" stroke="#63e2c1" stroke-width="2.5"'
      : 'fill="#ffbf65"';
    return `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="5" ${style}/>`;
  });
  return `<path d="${grid}" fill="none" stroke="#34475c"/><g text-anchor="middle" fill="#b5c7dc" font-size="14">${ticks}</g><g stroke="#63e2c1" stroke-width="2.5" stroke-linejoin="round">${shape}</g>${markers.join("")}`;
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
    undo = get<HTMLButtonElement>("#hull-undo"),
    clear = get<HTMLButtonElement>("#hull-clear"),
    form = get<HTMLFormElement>("#hull-form");
  function paint(note = "") {
    chart.innerHTML = hullDrawing(points);
    const description = hullReadout(points);
    chart.setAttribute("aria-label", "Convex hull: " + description);
    message.textContent = note + description;
    undo.disabled = clear.disabled = points.length === 0;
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
  form.onsubmit = (e) => {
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
    add((p.x - left) / step, (bottom - p.y) / step);
  });
  undo.onclick = () => {
    points.pop();
    paint();
  };
  clear.onclick = () => {
    points = [];
    paint();
  };
  get<HTMLButtonElement>("#hull-reset").onclick = () => {
    form.reset();
    points = [...hullStart];
    paint();
  };
  paint();
}
