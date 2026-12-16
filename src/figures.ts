import {
  classify,
  intersect,
  expectedRecords,
  recordExpectations,
  homogeneousProjection,
  radians,
  type Point,
} from "./domain.ts";
import { localizedReading, type Locale } from "./language.ts";
const f = (value: number) => value.toFixed(2);
export function torus(focal: number, turn = -23): string {
  function project(u: number, v: number): [number, number, number] {
    const ring = 1.42 + 0.48 * Math.cos(v);
    const x = ring * Math.cos(u),
      y = ring * Math.sin(u),
      z = 0.48 * Math.sin(v);
    const ax = radians(53),
      az = radians(turn);
    const Y = y * Math.cos(ax) - z * Math.sin(ax),
      Z = y * Math.sin(ax) + z * Math.cos(ax);
    const horizontal = x * Math.cos(az) + Z * Math.sin(az);
    const depth = -x * Math.sin(az) + Z * Math.cos(az);
    const roll = radians(-13);
    // The entire torus is in front of the pinhole for every supported yaw.
    const projected = homogeneousProjection(
      horizontal * Math.cos(roll) - Y * Math.sin(roll),
      horizontal * Math.sin(roll) + Y * Math.cos(roll),
      6.6 - depth,
      198 * focal,
    )!;
    return [260 + projected.x, 137.5 + projected.y, depth];
  }
  const lines: { depth: number; d: string; accent: boolean }[] = [];
  function loop(
    n: number,
    fn: (s: number) => [number, number, number],
    accent: boolean,
  ) {
    const pts = Array.from({ length: n + 1 }, (_, i) =>
      fn((i * 2 * Math.PI) / n),
    );
    for (let j = 0; j < n; j++) {
      const [x, y, z] = pts[j],
        [x2, y2, z2] = pts[j + 1];
      lines.push({
        depth: (z + z2) / 2,
        d: `M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}`,
        accent,
      });
    }
  }
  for (let i = 0; i < 28; i++)
    loop(20, (v) => project((i * Math.PI) / 14, v), i % 7 === 0);
  for (let i = 0; i < 12; i++)
    loop(60, (u) => project(u, (i * Math.PI) / 6), i === 1 || i === 6);
  // Group sorted segments into four depth bands to bound the number of DOM nodes.
  const buckets = Array.from({ length: 8 }, () => "");
  lines.forEach((l) => {
    const band = Math.max(0, Math.min(3, Math.floor((l.depth + 1.8) / 0.9)));
    buckets[band * 2 + Number(l.accent)] += l.d;
  });
  return buckets
    .map(
      (d, i) =>
        `<path d="${d}" fill="none" stroke="${i % 2 ? "#b1c2ff" : "#b9c9de"}" opacity="${(0.19 + Math.floor(i / 2) * 0.21).toFixed(2)}" stroke-width="${i % 2 ? 1.55 : 0.85}"/>`,
    )
    .join("");
}
export function recordChart(n: number, dims: number): string {
  if (n === 0) throw new RangeError("A record chart needs at least one draw.");
  // Every dimension uses the same scale for a given sample size. The
  // one-dimensional harmonic sum is an upper bound on every series.
  const ceiling = Math.ceil(expectedRecords(n, 1));
  const x = (k: number) => 46 + ((k - 1) / Math.max(1, n - 1)) * 430;
  const y = (v: number) => 190 - (v / ceiling) * 148;
  const series = Array.from(recordExpectations(n, dims));
  const path = series
    .map((value, i) => `${i ? "L" : "M"}${f(x(i + 1))} ${f(y(value))}`)
    .join("");
  const ticks = Array.from({ length: ceiling + 1 }, (_, value) => {
    const lineY = f(y(value));
    return `<path d="M46 ${lineY}h430" fill="none" stroke="#596578" opacity=".55"/><text x="35" y="${lineY}" dy=".35em" text-anchor="end">${value}</text>`;
  }).join("");
  return `<g fill="#c5cbd6" font-size="13" font-family="monospace">${ticks}<path d="M46 40V190H476" fill="none" stroke="#919ca7"/><text x="46" y="24">Expected records</text><text x="46" y="211" text-anchor="middle">1</text><text x="476" y="211" text-anchor="middle">${n}</text><text x="261" y="229" text-anchor="middle">Draws</text></g><path d="${path}" fill="none" stroke="#aebdff" stroke-width="3"/><circle cx="${f(x(n))}" cy="${f(y(series[n - 1]))}" r="5" fill="#c0ccff"/>`;
}
/** Render the same Cartesian model for the first paint and every slider change. */
export function linePlot(
  slope: number,
  intercept: number,
  locale: Locale = "en",
) {
  const scale = 24;
  const screenX = (x: number) => 250 + x * scale;
  const screenY = (y: number) => 120 - y * scale;
  const stroke = (m: number, b: number, color: string, dash = "") =>
    `<path d="M${screenX(-11)} ${screenY(-11 * m + b)} L${screenX(11)} ${screenY(11 * m + b)}" fill="none" stroke="${color}" stroke-width="2.6" stroke-dasharray="${dash}"/>`;
  const hit = intersect(
    { a: 0.5, b: -1, c: 1 },
    { a: slope, b: -1, c: intercept },
  );
  let drawing =
    stroke(0.5, 1, "#ddd7cb") +
    stroke(slope, intercept, "#ff704c", hit.kind === "coincident" ? "8 7" : "");
  let message: string;
  if (hit.kind === "point") {
    const { x, y } = hit.point;
    const cx = screenX(x),
      cy = screenY(y);
    const inside = cx >= 0 && cx <= 500 && cy >= 0 && cy <= 240;
    if (inside)
      drawing += `<circle cx="${cx}" cy="${cy}" r="6.8" fill="#121310" stroke="#fd7957" stroke-width="2.6"/>`;
    const coordinate = (n: number) =>
      localizedReading(String(Number(n.toFixed(3))), locale);
    message = `Unique intersection · (${coordinate(x)}, ${coordinate(y)})${inside ? "" : " · outside this view"}`;
  } else {
    message =
      hit.kind === "parallel"
        ? "Parallel · no intersection."
        : "Coincident · infinitely many intersections.";
  }
  return { drawing, message, kind: hit.kind };
}

export function cloudPlot(points: Point[], centres: Point[]): string {
  const hues = ["#b6c4ff", "#edbc81", "#83cbc5"],
    memberships = classify(points, centres);
  // Equal pixel distances must represent equal data distances in a
  // nearest-centroid demo. Keep the viewport fixed across iterations.
  const x = (value: number) => f(40 + value * 2.3);
  const y = (value: number) => f(235 - value * 2.3);
  return (
    points
      .map(
        (p, i) =>
          `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="3.3" fill="${hues[memberships[i]]}" opacity=".79"/>`,
      )
      .join("") +
    centres
      .map(
        (p, i) =>
          `<g stroke="${hues[i]}" stroke-width="2.6" transform="translate(${x(p.x)} ${y(p.y)})"><circle r="8" fill="#141414"/><path d="M-4 0h8M0-4v8"/></g>`,
      )
      .join("")
  );
}
