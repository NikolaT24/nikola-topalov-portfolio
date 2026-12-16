/**
 * One half turn of a ruled band. At 2π each transverse coordinate v meets -v,
 * so both apparent edges form a single boundary. The same CPU renderer draws
 * the first printed frame and the visitor's chosen rotation.
 */
export const initialAngle = 18;
export const stripAspect = 720 / 380;

const arcs = 136;
const across = 12;
const ribs = 42;
const tau = Math.PI * 2;
const clamp = (x: number, lower: number, upper: number) =>
  Math.min(upper, Math.max(lower, x));
type Vec3 = [number, number, number];
type Sample = { p: Vec3; n: Vec3; u: number; v: number };

// p(u + 2π, v) = p(u, −v). The periodic part of the twist concentrates the
// turn near one shoulder. The gentle centreline bend keeps the ruling straight.
function profile(u: number) {
  const phase = u * 0.5 - 0.55 + 0.6 * Math.sin(u + 0.7);
  return {
    c: Math.cos(u),
    s: Math.sin(u),
    twistCos: Math.cos(phase),
    twistSin: Math.sin(phase),
    twistRate: 0.5 + 0.6 * Math.cos(u + 0.7),
    bend: 0.18 * Math.sin(2 * u - 0.25),
    bendRate: 0.36 * Math.cos(2 * u - 0.25),
  };
}
function ruledPoint(p: ReturnType<typeof profile>, v: number): Vec3 {
  const radial = 1 + 0.56 * v * p.twistCos;
  return [
    1.35 * radial * p.c,
    0.98 * radial * p.s,
    0.66 * v * p.twistSin + p.bend,
  ];
}
/** Surface position for u in radians and transverse coordinate v in [−1, 1]. */
export function stripPoint(u: number, v: number): Vec3 {
  return ruledPoint(profile(u), v);
}
function sample(u: number, v: number): Sample {
  // The derivatives ∂p/∂u and ∂p/∂v determine the local engraving and light.
  const p = profile(u);
  const radius = 1 + 0.56 * v * p.twistCos;
  const radiusRate = -0.56 * v * p.twistSin * p.twistRate;
  const ux = 1.35 * (radiusRate * p.c - radius * p.s);
  const uy = 0.98 * (radiusRate * p.s + radius * p.c);
  const uz = 0.66 * v * p.twistCos * p.twistRate + p.bendRate;
  const vx = 1.35 * 0.56 * p.twistCos * p.c;
  const vy = 0.98 * 0.56 * p.twistCos * p.s;
  const vz = 0.66 * p.twistSin;
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  const norm = Math.hypot(nx, ny, nz);
  return {
    p: ruledPoint(p, v),
    n: [nx / norm, ny / norm, nz / norm],
    u: u / tau,
    v: (v + 1) * 0.5,
  };
}

// Mesh and antialias tables are shared by every draw, including offscreen use.
const mesh: Sample[] = [];
for (let i = 0; i <= arcs; i++)
  for (let j = 0; j <= across; j++)
    mesh.push(sample((tau * i) / arcs, (2 * j) / across - 1));

// Paper tones move from cobalt in the recesses to a warm white at the lit edge.
const stops: Vec3[] = [
  [32, 45, 144],
  [48, 70, 166],
  [78, 102, 187],
  [125, 148, 207],
  [175, 192, 218],
  [213, 222, 225],
  [236, 237, 221],
  [255, 249, 228],
];
const palette = new Uint8ClampedArray(256 * 3);
for (let i = 0; i < 256; i++) {
  const segment = (i / 255) * (stops.length - 1),
    a = Math.min(stops.length - 2, Math.floor(segment));
  const fraction = segment - a;
  for (let k = 0; k < 3; k++)
    palette[i * 3 + k] =
      stops[a][k] + fraction * (stops[a + 1][k] - stops[a][k]);
}

// Integrating two narrow ink strokes over one pixel keeps the print quiet even
// where the projected distance between adjacent contours falls below a pixel.
const widths = Array.from({ length: 42 }, (_, i) => 0.05 * Math.pow(1.13, i));
const engravings = new Float32Array(widths.length * 256);
function pulseIntegral(x: number, duty: number): number {
  const period = Math.floor(x);
  return period * duty + Math.min(x - period, duty);
}
for (let i = 0; i < widths.length; i++)
  for (let j = 0; j < 256; j++) {
    const width = widths[i],
      x = (j + 0.5) / 256;
    const coverage = (offset: number, duty: number) =>
      (pulseIntegral(x + offset + width / 2, duty) -
        pulseIntegral(x + offset - width / 2, duty)) /
      width;
    engravings[i * 256 + j] =
      -55 * coverage(0.13, 0.22) + 28 * coverage(-0.15, 0.18);
  }
function bandTable(pixelWidth: number): number {
  const band = Math.round(
    Math.log(Math.max(0.05, pixelWidth) / 0.05) / Math.log(1.13),
  );
  return clamp(band, 0, widths.length - 1) * 256;
}

type Projected = {
  x: number;
  y: number;
  z: number;
  nz: number;
  lit: number;
  back: number;
  u: number;
  v: number;
};
function light(x: number, y: number, z: number): number {
  const diffuse = Math.max(0, -0.45 * x + 0.76 * y + 0.47 * z);
  const shine = Math.pow(Math.max(0, -0.27 * x + 0.45 * y + 0.85 * z), 17);
  const rim = Math.pow(1 - Math.max(0, z), 3);
  return (
    255 *
    clamp(
      0.225 +
        0.63 * diffuse +
        0.14 * shine +
        0.085 * rim +
        0.04 * y +
        0.075 * Math.max(0, 0.65 * x - 0.6 * y + 0.47 * z),
      0,
      1,
    )
  );
}
function project(angle: number, width: number, height: number): Projected[] {
  const yaw = (((angle % 360) - 85) * Math.PI) / 180,
    ca = Math.cos(yaw),
    sa = Math.sin(yaw);
  const pitch = 0.45,
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const roll = -0.14,
    cr = Math.cos(roll),
    sr = Math.sin(roll);
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  const vertices = mesh.map(({ p, n, u, v }) => {
    const lateral = p[0] * ca - p[1] * sa,
      forward = p[0] * sa + p[1] * ca;
    const up = p[2] * cp - forward * sp,
      z = forward * cp + p[2] * sp;
    const x = lateral * cr + up * sr,
      y = lateral * sr - up * cr;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    const nl = n[0] * ca - n[1] * sa,
      nf = n[0] * sa + n[1] * ca,
      nu = n[2] * cp - nf * sp;
    const nx = nl * cr + nu * sr,
      ny = -nl * sr + nu * cr,
      nz = nf * cp + n[2] * sp;
    return {
      x,
      y,
      z,
      nz,
      lit: light(nx, ny, nz),
      back: light(-nx, -ny, -nz),
      u,
      v,
    };
  });
  const scale = Math.min(
    (0.91 * width) / (right - left),
    (0.87 * height) / (bottom - top),
  );
  const dx = (width - scale * (left + right)) / 2,
    dy = (height - scale * (top + bottom)) / 2;
  for (const p of vertices) {
    p.x = p.x * scale + dx;
    p.y = p.y * scale + dy;
  }
  return vertices;
}

/** RGBA on transparent paper, suitable for ImageData or a build-time PNG/WebP. */
export function rasterizeStrip(
  angle: number,
  width: number,
  height: number,
): Uint8ClampedArray<ArrayBuffer> {
  if (
    !Number.isFinite(angle) ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 12_000_000
  )
    throw new RangeError(
      "Expected a finite rotation and positive integer print dimensions up to 12 megapixels.",
    );
  const pixels = new Uint8ClampedArray(width * height * 4);
  const depth = new Float32Array(width * height).fill(-Infinity);
  const vertices = project(angle, width, height);
  const rimWidth = Math.max(0.85, (1.2 * width) / 720);
  function triangle(a: Projected, b: Projected, c: Projected) {
    // Sort only in screen y, keeping each interpolation attribute attached.
    if (a.y > b.y) [a, b] = [b, a];
    if (b.y > c.y) [b, c] = [c, b];
    if (a.y > b.y) [a, b] = [b, a];
    const dxB = b.x - a.x,
      dyB = b.y - a.y,
      dxC = c.x - a.x,
      dyC = c.y - a.y;
    const det = dxB * dyC - dxC * dyB;
    if (Math.abs(det) < 0.00001) return;
    const top = Math.max(0, Math.ceil(a.y - 0.5)),
      bottom = Math.min(height, Math.ceil(c.y - 0.5));
    if (top >= bottom) return;
    const inv = 1 / det;
    const front = a.nz + b.nz + c.nz >= 0;
    const ta = front ? a.lit : a.back,
      tb = front ? b.lit : b.back,
      tc = front ? c.lit : c.back;
    // Each attribute varies affinely in screen space under orthographic projection.
    // Compute its two derivatives once, then advance by addition across a scanline.
    const zB = b.z - a.z,
      zC = c.z - a.z;
    const zx = (zB * dyC - zC * dyB) * inv,
      zy = (dxB * zC - dxC * zB) * inv;
    const vB = b.v - a.v,
      vC = c.v - a.v;
    const vx = (vB * dyC - vC * dyB) * inv,
      vy = (dxB * vC - dxC * vB) * inv;
    const tx = ((tb - ta) * dyC - (tc - ta) * dyB) * inv,
      ty = (dxB * (tc - ta) - dxC * (tb - ta)) * inv;
    const uB = b.u - a.u,
      uC = c.u - a.u;
    const ux = (uB * dyC - uC * dyB) * inv,
      uy = (dxB * uC - dxC * uB) * inv;
    const dv = Math.hypot(vx, vy),
      ribsTable = bandTable(dv * ribs),
      crossTable = bandTable(Math.hypot(ux, uy) * 56);
    const ac = dxC / dyC,
      ab = dyB > 0 ? dxB / dyB : 0,
      bc = c.y > b.y ? (c.x - b.x) / (c.y - b.y) : 0;
    for (let y = top; y < bottom; y++) {
      const yy = y + 0.5 - a.y,
        x1 = a.x + yy * ac;
      const x2 = y + 0.5 < b.y ? a.x + yy * ab : b.x + (y + 0.5 - b.y) * bc;
      const start = Math.max(0, Math.ceil(Math.min(x1, x2) - 0.5)),
        end = Math.min(width, Math.ceil(Math.max(x1, x2) - 0.5));
      const xx = start + 0.5 - a.x;
      let z = a.z + zx * xx + zy * yy,
        v = a.v + vx * xx + vy * yy,
        u = a.u + ux * xx + uy * yy,
        t = ta + tx * xx + ty * yy;
      for (let x = start; x < end; x++, z += zx, v += vx, u += ux, t += tx) {
        const index = y * width + x;
        // Only the sample nearest the camera contributes to a folded-over region.
        if (z <= depth[index]) continue;
        depth[index] = z;
        const rib = engravings[ribsTable + (((v * ribs * 256) | 0) & 255)];
        const cross = engravings[crossTable + (((u * 56 * 256) | 0) & 255)];
        const edgeDistance = Math.min(v, 1 - v) / Math.max(0.00001, dv);
        const edge = Math.max(0, 1 - edgeDistance / rimWidth);
        const tone =
          clamp(Math.round(t + rib + cross * 0.055 + edge * 58), 0, 255) * 3;
        const at = index * 4;
        pixels[at] = palette[tone];
        pixels[at + 1] = palette[tone + 1];
        pixels[at + 2] = palette[tone + 2];
        pixels[at + 3] = 255;
      }
    }
  }
  for (let i = 0; i < arcs; i++)
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j,
        b = a + across + 1;
      triangle(vertices[a], vertices[b], vertices[a + 1]);
      triangle(vertices[b], vertices[b + 1], vertices[a + 1]);
    }
  return pixels;
}

/** Set canvas.width/height to the desired backing resolution before drawing. */
export function drawStrip(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  angle: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || !("putImageData" in ctx)) return;
  const frame = rasterizeStrip(angle, canvas.width, canvas.height);
  ctx.putImageData(new ImageData(frame, canvas.width, canvas.height), 0, 0);
}
