export interface Point {
  x: number;
  y: number;
}
export interface Line {
  a: number;
  b: number;
  c: number;
}
export type Intersection =
  | { kind: "point"; point: Point }
  | { kind: "parallel" }
  | { kind: "coincident" };
export const radians = (degrees: number): number => (degrees * Math.PI) / 180;
export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const floatBits = new DataView(new ArrayBuffer(8));
const hiddenBit = 1n << 52n;

/** Every finite binary64 value is an integer multiple of 2⁻¹⁰⁷⁴, including subnormals. */
function exactUnits(value: number): bigint {
  floatBits.setFloat64(0, Math.abs(value));
  const exponent = floatBits.getUint32(0) >>> 20;
  const fraction = floatBits.getBigUint64(0) & (hiddenBit - 1n);
  const magnitude =
    exponent === 0 ? fraction : (hiddenBit + fraction) << BigInt(exponent - 1);
  return value < 0 ? -magnitude : magnitude;
}

function lineUnits({ a, b, c }: Line): [bigint, bigint, bigint] {
  if (![a, b, c].every(Number.isFinite) || (a === 0 && b === 0))
    throw new RangeError(
      "A line needs finite coefficients and a nonzero normal.",
    );
  return [exactUnits(a), exactUnits(b), exactUnits(c)];
}

/** Round an exact coordinate to binary64 once, with ties going to the even significand. */
function coordinate(numerator: bigint, denominator: bigint): number {
  if (numerator === 0n) return 0;
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  let exponent = n.toString(2).length - d.toString(2).length;
  // Compare n/d with 2^exponent by shifting on the integer side of the fraction.
  const belowPower =
    exponent >= 0 ? n < d << BigInt(exponent) : n << BigInt(-exponent) < d;
  if (belowPower) exponent--;

  const place = Math.max(-1074, exponent - 52);
  const scaledN = place < 0 ? n << BigInt(-place) : n;
  const scaledD = place > 0 ? d << BigInt(place) : d;
  let significand = scaledN / scaledD;
  const twiceRemainder = 2n * (scaledN % scaledD);
  if (
    twiceRemainder > scaledD ||
    (twiceRemainder === scaledD && significand % 2n === 1n)
  )
    significand++;
  const magnitude = Number(significand) * 2 ** place;
  if (magnitude === 0 || !Number.isFinite(magnitude))
    throw new RangeError(
      "The lines intersect, but a coordinate is outside the nonzero finite range of binary64.",
    );
  return negative ? -magnitude : magnitude;
}

/** Cramer's rule, using exact determinants of the supplied coefficients to decide topology. */
export function intersect(first: Line, second: Line): Intersection {
  const [a, b, c] = lineUnits(first);
  const [d, e, f] = lineUnits(second);
  const det = a * e - b * d;
  const x = b * f - c * e;
  const y = c * d - a * f;
  if (det === 0n)
    return { kind: x === 0n && y === 0n ? "coincident" : "parallel" };
  return {
    kind: "point",
    point: { x: coordinate(x, det), y: coordinate(y, det) },
  };
}

export const initialBookedSeats: readonly string[] = ["C3", "C4"];

export type Reservation =
  { ok: true; occupied: Set<string> } | { ok: false; reason: string };
export function reserve(
  rows: number,
  cols: number,
  occupied: ReadonlySet<string>,
  seats: string[],
): Reservation {
  if (!seats.length) return { ok: false, reason: "Choose at least one seat." };
  const batch = new Set<string>();
  for (const seat of seats) {
    const match = /^([A-Z])([1-9]\d*)$/.exec(seat);
    if (
      !match ||
      match[1].charCodeAt(0) - 65 >= rows ||
      Number(match[2]) > cols
    )
      return { ok: false, reason: `Seat ${seat} is outside the plan.` };
    if (occupied.has(seat))
      return { ok: false, reason: `Seat ${seat} is already booked.` };
    if (batch.has(seat))
      return { ok: false, reason: `Seat ${seat} appears twice.` };
    batch.add(seat);
  }
  return { ok: true, occupied: new Set([...occupied, ...batch]) };
}

export function homogeneousProjection(
  x: number,
  y: number,
  z: number,
  focal: number,
): Point | null {
  if (z === 0) return null;
  return { x: (focal * x) / z, y: (focal * y) / z };
}

/** Cumulative expected simultaneous-record counts after draws 1 through n. */
export function* recordExpectations(n: number, dimensions: number) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError("Draw count must be a nonnegative integer.");
  if (!Number.isSafeInteger(dimensions) || dimensions < 1)
    throw new RangeError("Dimension must be a positive integer.");
  let expectation = 0;
  for (let k = 1; k <= n; k++) {
    expectation += 1 / k ** dimensions;
    yield expectation;
  }
}

export function expectedRecords(n: number, dimensions: number): number {
  let total = 0;
  for (const value of recordExpectations(n, dimensions)) total = value;
  return total;
}

export function seededCloud(): Point[] {
  let state = 42;
  function sample() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  return Array.from({ length: 90 }, (_, i) => {
    const center = [
      { x: 25, y: 29 },
      { x: 75, y: 36 },
      { x: 48, y: 73 },
    ][i % 3];
    return {
      x: center.x + (sample() + sample() - 1) * 23,
      y: center.y + (sample() + sample() - 1) * 26,
    };
  });
}
export const initialCentres = (): Point[] => [
  { x: 15, y: 20 },
  { x: 25, y: 51 },
  { x: 65, y: 82 },
];
export const distance2 = (p: Point, q: Point): number =>
  (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
export function classify(points: Point[], centres: Point[]): number[] {
  if (points.length && !centres.length)
    throw new RangeError(
      "At least one centroid is required to classify points.",
    );
  return points.map((p) =>
    centres.reduce(
      (best, c, i) =>
        distance2(p, c) < distance2(p, centres[best]) ? i : best,
      0,
    ),
  );
}
export function clusterStep(points: Point[], centres: Point[]): Point[] {
  const sums = centres.map(() => ({ x: 0, y: 0, n: 0 }));
  classify(points, centres).forEach((group, i) => {
    sums[group].x += points[i].x;
    sums[group].y += points[i].y;
    sums[group].n++;
  });
  return sums.map((s, i) =>
    s.n ? { x: s.x / s.n, y: s.y / s.n } : { ...centres[i] },
  );
}
export function clusterError(points: Point[], centres: Point[]): number {
  return classify(points, centres).reduce(
    (sum, group, i) => sum + distance2(points[i], centres[group]),
    0,
  );
}
