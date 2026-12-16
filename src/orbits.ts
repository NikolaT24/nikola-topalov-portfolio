import { radians } from "./domain.ts";
type V = [number, number, number];
export const initialOrbit = 18;
const rings: {
  radii: [number, number];
  pitch: number;
  yaw: number;
  roll: number;
  color: string;
  opacity: number;
  width: number;
}[] = [
  {
    radii: [247, 201],
    pitch: 69,
    yaw: -14,
    roll: -26,
    color: "#c1ccff",
    opacity: 0.97,
    width: 1.65,
  },
  {
    radii: [235, 189],
    pitch: 71,
    yaw: -12,
    roll: -26,
    color: "#828fe7",
    opacity: 0.44,
    width: 0.72,
  },
  {
    radii: [195, 171],
    pitch: 62,
    yaw: -45,
    roll: 66,
    color: "#91a3ff",
    opacity: 0.63,
    width: 0.97,
  },
  {
    radii: [211, 168],
    pitch: 61,
    yaw: -42,
    roll: 63,
    color: "#9eabc0",
    opacity: 0.43,
    width: 0.7,
  },
  {
    radii: [214, 172],
    pitch: 55,
    yaw: 16,
    roll: 22,
    color: "#c4c6ce",
    opacity: 0.38,
    width: 0.72,
  },
];
function point(t: number, ring: (typeof rings)[number], angle: number): V {
  const x = Math.cos(t) * ring.radii[0],
    y = Math.sin(t) * ring.radii[1];
  const p = radians(ring.pitch),
    a = radians(ring.yaw + (angle - initialOrbit) * 0.66),
    r = radians(ring.roll + (angle - initialOrbit) * 0.13);
  const v = y * Math.cos(p),
    z = y * Math.sin(p);
  const h = x * Math.cos(a) + z * Math.sin(a);
  return [
    280 + h * Math.cos(r) - v * Math.sin(r),
    225 + h * Math.sin(r) + v * Math.cos(r),
    -x * Math.sin(a) + z * Math.cos(a),
  ];
}
/** Split projection strokes by depth to composite the portrait between the far and near halves. */
export function orbitPaths(angle: number): { back: string; front: string } {
  const layers = ["", ""];
  rings.forEach((ring, k) => {
    const paths = ["", ""];
    let last = point(0, ring, angle),
      previousLayer = -1;
    for (let i = 1; i <= 144; i++) {
      const next = point((2 * Math.PI * i) / 144, ring, angle);
      const layer = (last[2] + next[2]) / 2 > 0 ? 1 : 0;
      if (previousLayer !== layer)
        paths[layer] += `M${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
      paths[layer] += `L${next[0].toFixed(1)} ${next[1].toFixed(1)}`;
      last = next;
      previousLayer = layer;
    }
    paths.forEach(
      (d, layer) =>
        (layers[layer] +=
          `<path d="${d}" fill="none" stroke="${ring.color}" stroke-width="${ring.width}" opacity="${ring.opacity}"/>`),
    );
    if (k === 0 || k === 2) {
      const dot = point((k === 0 ? 0.98 : 1.7) * Math.PI, ring, angle);
      layers[dot[2] > 0 ? 1 : 0] +=
        `<circle cx="${dot[0].toFixed(1)}" cy="${dot[1].toFixed(1)}" r="3.15" fill="#e5e9ff"/>`;
    }
  });
  return { back: layers[0], front: layers[1] };
}
