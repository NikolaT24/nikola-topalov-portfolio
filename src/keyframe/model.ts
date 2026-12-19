/** A bounded, deterministic model of fresh authentication after Secret rotation.
 * Ticks are illustrative. Kubernetes does not guarantee these delivery times.
 */
export type Mode = "poll" | "read" | "env" | "subpath";

export interface Pod {
  /** First tick when the diagnostic full volume has the new version. */
  mount: number;
  /** A polling process reads at t % 4 === phase. Other readers ignore this. */
  phase: number;
  /** First tick a fresh request uses the new version. Null means never. */
  loaded: number | null;
}

export type Trace = [Pod, Pod, Pod];

export interface Analysis {
  total: number;
  failed: number;
  earliest: number | null;
  passing: Trace | null;
  failing: Trace | null;
  /** Both outcomes are possible with identical mounts and just one phase change. */
  paired: boolean;
  /** Number of schedules failing at each possible cutover, from 0 through 10. */
  histogram: number[];
}

const horizon = 10;
const period = 4;

/** Enumerate one pod's 16 indexed choices, retaining even unused phases. */
function choices(mode: Mode, replacement: number | null): Pod[] {
  const states: Pod[] = [];
  for (let mount = 1; mount <= 4; mount++) {
    for (let phase = 0; phase < period; phase++) {
      // Projection precedes polling, so a poll exactly at mount succeeds.
      const nextPoll = mount + ((phase - mount + period) % period);
      let loaded: number | null = null;
      if (mode === "poll") loaded = nextPoll;
      if (mode === "read") loaded = mount;
      // Neither a startup environment value nor a subPath binding follows
      // updates of the separate diagnostic volume. A replacement starts fresh.
      if (replacement !== null && (loaded === null || loaded > replacement)) {
        loaded = replacement;
      }
      states.push({ mount, phase, loaded });
    }
  }
  return states;
}

function readyAt(pod: Pod): number {
  return pod.loaded ?? Infinity;
}

/**
 * Keep A and B fixed and isolate C. Mixed outcomes only occur under read
 * or poll. In both cases C can be the last reader, even with a rollout.
 */
function witnesses(a: Pod[], b: Pod[], c: Pod[], cut: number) {
  const first = a.find((p) => p.mount === 1 && p.phase === 1)!;
  const secondTick = cut === 1 ? 1 : 2;
  const second = b.find(
    (p) => p.mount === secondTick && p.phase === secondTick,
  )!;
  // The closest successful read to the cut makes the boundary visible.
  const pass = c
    .filter((p) => readyAt(p) <= cut)
    .sort((x, y) => readyAt(y) - readyAt(x) || y.mount - x.mount)[0];
  const late = c.filter((p) => readyAt(p) > cut);
  const sameMount = late.filter((p) => p.mount === pass?.mount);
  // Polling can miss a newly projected file by nearly a full period.
  // With per-request reads only a different delivery tick can change the result.
  const fail = sameMount.length
    ? sameMount.sort((x, y) => readyAt(y) - readyAt(x))[0]
    : pass
      ? late.find((p) => p.phase === pass.phase)
      : late.find((p) => p.mount === 4 && p.phase === 3);
  const trace = (pod?: Pod): Trace | null =>
    pod ? [{ ...first }, { ...second }, { ...pod }] : null;
  return {
    passing: trace(pass),
    failing: trace(fail),
    paired: sameMount.length > 0,
  };
}

/**
 * Publish at tick zero. Each tick projects, polls, replaces (if scheduled),
 * retires the old version at the selected cut, then probes each pod once.
 * Counts are over indexed schedules, not probabilities.
 */
export function analyze(mode: Mode, cut: number, rollout: boolean): Analysis {
  if (!["poll", "read", "env", "subpath"].includes(mode)) {
    throw new TypeError("Expected poll, read, env or subpath");
  }
  if (!Number.isInteger(cut) || cut < 0 || cut > horizon) {
    throw new RangeError("Cutover must be an integer from 0 to 10");
  }
  if (typeof rollout !== "boolean") {
    throw new TypeError("Rollout must be a boolean");
  }

  const otherMode = mode === "read" ? "read" : "poll";
  const a = choices(otherMode, rollout ? 5 : null);
  const b = choices(otherMode, rollout ? 6 : null);
  const c = choices(mode, rollout ? 7 : null);
  const total = a.length * b.length * c.length;
  const completed = new Array<number>(horizon + 1).fill(0);
  for (const x of a) {
    for (const y of b) {
      for (const z of c) {
        const last = Math.max(readyAt(x), readyAt(y), readyAt(z));
        if (last <= horizon) completed[last] = completed[last]! + 1;
      }
    }
  }
  // Each schedule changes from failing to passing at most once.
  let pending = total;
  const histogram = completed.map((count) => {
    pending -= count;
    return pending;
  });
  const earliest = histogram.indexOf(0);
  return {
    total,
    failed: histogram[cut]!,
    earliest: earliest < 0 ? null : earliest,
    ...witnesses(a, b, c, cut),
    histogram,
  };
}
