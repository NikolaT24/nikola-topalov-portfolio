/** Integer coordinates are bounded so each translated coordinate is exact in binary64. */
export const coordinateLimit = 1_000_000_000;
export type IntPoint = readonly [number, number];
export type Triangle = readonly [IntPoint, IntPoint, IntPoint];
export type Sign = -1 | 0 | 1;
export const fixtureScale = 2 ** 27;
const unitRoundoff = Number.EPSILON / 2;
const errorCoefficient = (3 + 16 * unitRoundoff) * unitRoundoff;
export function nearLine(k: number, n = fixtureScale): Triangle {
  return [
    [0, 0],
    [n, n - 1],
    [2 * n + k, 2 * n - 2 + k],
  ];
}
export const ordinary: Triangle = [
  [0, 0],
  [4, 1],
  [1, 3],
];
function validate(points: Triangle): void {
  if (
    points.length !== 3 ||
    !points.every(
      (p) =>
        p.length === 2 &&
        p.every((v) => Number.isInteger(v) && Math.abs(v) <= coordinateLimit),
    )
  )
    throw new RangeError(
      "Each coordinate must be an integer from −1,000,000,000 to 1,000,000,000.",
    );
}
const signBig = (v: bigint): Sign => (v < 0n ? -1 : v > 0n ? 1 : 0);
export const signLabel = (sign: Sign): string =>
  sign === 1 ? "Left turn" : sign === -1 ? "Right turn" : "Collinear";
export function exactProducts([
  [ax, ay],
  [bx, by],
  [cx, cy],
]: Triangle): readonly [bigint, bigint] {
  return [
    (BigInt(bx) - BigInt(ax)) * (BigInt(cy) - BigInt(ay)),
    (BigInt(by) - BigInt(ay)) * (BigInt(cx) - BigInt(ax)),
  ];
}
export function orient(points: Triangle) {
  validate(points);
  const [[ax, ay], [bx, by], [cx, cy]] = points;
  const p = (bx - ax) * (cy - ay),
    q = (by - ay) * (cx - ax);
  const determinant = p - q;
  const bound = errorCoefficient * (Math.abs(p) + Math.abs(q));
  if (Math.abs(determinant) > bound)
    return {
      sign: Math.sign(determinant) as Sign,
      path: "filtered" as const,
      determinant,
      bound,
      p,
      q,
    };
  const [left, right] = exactProducts(points);
  return {
    sign: signBig(left - right),
    path: "exact" as const,
    determinant,
    bound,
    p,
    q,
  };
}
/** A separate algebraic expression acts as an oracle in the reproducible sweep. */
export function shoelace([[ax, ay], [bx, by], [cx, cy]]: Triangle): bigint {
  return (
    BigInt(ax) * (BigInt(by) - BigInt(cy)) +
    BigInt(bx) * (BigInt(cy) - BigInt(ay)) +
    BigInt(cx) * (BigInt(ay) - BigInt(by))
  );
}
export type Verification = {
  tested: number;
  disagreements: number;
  naiveMisses: number;
  fallbacks: number;
  seed: number;
};
export function verifyKernel(seed: number): Verification {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError("Seed must be an unsigned 32-bit integer.");
  let state = seed >>> 0;
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }
  const result: Verification = {
    tested: 0,
    disagreements: 0,
    naiveMisses: 0,
    fallbacks: 0,
    seed,
  };
  function check(t: Triangle) {
    const r = orient(t),
      reference = signBig(shoelace(t));
    result.tested++;
    if (r.sign !== reference) result.disagreements++;
    if (Math.sign(r.determinant) !== reference) result.naiveMisses++;
    if (r.path === "exact") result.fallbacks++;
  }
  const lattice: IntPoint[] = [];
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++) lattice.push([x, y]);
  for (const a of lattice)
    for (const b of lattice) for (const c of lattice) check([a, b, c]);
  const wide = (): IntPoint => [
    (next() % 2_000_000_001) - coordinateLimit,
    (next() % 2_000_000_001) - coordinateLimit,
  ];
  for (let i = 0; i < 4096; i++) check([wide(), wide(), wide()]);
  for (let i = 0; i < 4096; i++) {
    const n = 2 ** 26 + (next() % 2 ** 27);
    const k = Number(next() % 17) - 8;
    const dx = Number(next() % 2001) - 1000,
      dy = Number(next() % 2001) - 1000;
    const [a, b, c] = nearLine(k, n);
    const shift = ([x, y]: IntPoint): IntPoint => [x + dx, y + dy];
    check([shift(a), shift(b), shift(c)]);
  }
  return result;
}
