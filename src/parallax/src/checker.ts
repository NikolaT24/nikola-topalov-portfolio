/** Completed operations on one atomic register, observed on one timeline. */
export type Op = {
  id: string;
  kind: "read" | "write";
  value: number;
  start: number;
  end: number;
};
export type Trace = { initial: number; ops: Op[] };

export type Analysis = {
  legal: boolean;
  /** Minimum reversed real-time pairs. Null means no order explains the reads. */
  cost: number | null;
  order: string[] | null;
  /** Each pair points in the original real-time direction, earlier to later. */
  relaxed: [string, string][];
  /** Distinct (remaining operations, register value) states examined. */
  states: number;
};

export type Verification =
  | { valid: true; reason: "ok" }
  | { valid: false; reason: "permutation" | "time" | "value" };

function record(
  value: unknown,
  keys: string[],
  name: string,
): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length ||
    !keys.every((key) => {
      const field = Object.getOwnPropertyDescriptor(value, key);
      return field && "value" in field;
    })
  )
    throw new TypeError(name + " must contain exactly " + keys.join(", "));
  return value as Record<string, unknown>;
}

function list(value: unknown): value is unknown[] {
  if (
    !Array.isArray(value) ||
    value.length < 1 ||
    value.length > 12 ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    return false;
  for (let i = 0; i < value.length; i++) {
    const field = Object.getOwnPropertyDescriptor(value, i);
    if (!field || !("value" in field)) return false;
  }
  return true;
}

function integer(value: unknown, name: string) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new TypeError(name + " must be a nonnegative safe integer");
  return value;
}

export class TraceFormatError extends TypeError {}

/**
 * JSON.parse validates syntax, but loses repeated keys and can round a tiny
 * fraction into an integer. Revisit only the tokens needed by our wire format.
 * Consume entire quoted strings so braces and digits inside them stay inert.
 */
export function parseTraceJSON(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  const scopes: Set<string>[] = [];
  const tokens = /("(?:[^"\\]|\\.)*")(\s*:)?|[{}]|-?\d[\d.eE+-]*/g;
  for (const [token, quoted, field] of text.matchAll(tokens)) {
    if (token === "{") scopes.push(new Set());
    else if (token === "}") scopes.pop();
    else if (field) {
      // Escaped and literal spellings can refer to the same field.
      const key: string = JSON.parse(quoted);
      const scope = scopes.at(-1)!;
      if (scope.has(key)) throw new TraceFormatError("Duplicate JSON field");
      scope.add(key);
    } else if (!quoted && !/^-?\d+$/.test(token)) {
      throw new TraceFormatError("Use plain integer literals");
    }
  }
  return parsed;
}

/** Validate and copy the entire input before starting any exponential search. */
export function validate(input: unknown): Trace {
  const trace = record(input, ["initial", "ops"], "Trace");
  const initial = integer(trace.initial, "initial");
  if (!list(trace.ops))
    throw new TypeError("Expected 1 to 12 complete operations");
  const ids = new Set<string>();
  const ops: Op[] = [];
  for (let i = 0; i < trace.ops.length; i++) {
    const label = "ops[" + i + "]";
    const item = record(
      trace.ops[i],
      ["id", "kind", "value", "start", "end"],
      label,
    );
    const { id, kind } = item;
    if (typeof id !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,15}$/.test(id))
      throw new TypeError(
        label +
          ".id must start with an ASCII letter and contain 1 to 16 letters, digits, underscores or hyphens",
      );
    if (ids.has(id)) throw new TypeError(label + ".id must be unique");
    ids.add(id);
    if (kind !== "read" && kind !== "write")
      throw new TypeError(label + ".kind must be read or write");
    const value = integer(item.value, label + ".value");
    const start = integer(item.start, label + ".start");
    const end = integer(item.end, label + ".end");
    if (start >= end) throw new TypeError(label + ".start must precede end");
    ops.push({ id, kind, value, start, end });
  }
  return { initial, ops };
}

/**
 * Exact bounded linearizability search. Every prefix with the same remaining
 * set and register has the same possible suffixes. Picking i next reverses
 * exactly its still-unplaced real-time predecessors. Charging those pairs now
 * counts each reversal once, including transitive real-time constraints.
 *
 * At most n+1 register values occur per set and there are at most n choices per
 * state, giving O(n² 2^n) time and O(n 2^n) space. A positive-cost order is a
 * diagnostic explanation under weaker constraints, never a legal execution.
 */
export function analyze(input: unknown): Analysis {
  const { initial, ops } = validate(input);
  // Searching IDs in ASCII order and keeping the first optimum makes the
  // witness independent of trace input order, locale and platform.
  ops.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const size = 1 << ops.length;
  const before = ops.map((op) =>
    ops.reduce(
      (bits, prior, j) => (prior.end <= op.start ? bits | (1 << j) : bits),
      0,
    ),
  );
  const count = new Uint8Array(size);
  for (let m = 1; m < size; m++) count[m] = count[m >> 1] + (m & 1);
  type Choice = { cost: number; index: number };
  const memo: Map<number, Choice>[] = [];
  let states = 0;
  function solve(mask: number, current: number): Choice {
    const row = (memo[mask] ??= new Map<number, Choice>());
    const cached = row.get(current);
    if (cached) return cached;
    states++;
    let best: Choice = { cost: mask ? Infinity : 0, index: -1 };
    for (let i = 0; i < ops.length && best.cost > 0; i++) {
      const bit = 1 << i;
      if (!(mask & bit)) continue;
      const op = ops[i];
      if (op.kind === "read" && op.value !== current) continue;
      const penalty = count[mask & before[i]];
      if (penalty >= best.cost) continue;
      // Either the write sets op.value, or the read already matched it.
      const cost = penalty + solve(mask ^ bit, op.value).cost;
      if (cost < best.cost) best = { cost, index: i };
    }
    row.set(current, best);
    return best;
  }

  let mask = size - 1;
  let current = initial;
  const cost = solve(mask, current).cost;
  if (cost === Infinity)
    return { legal: false, cost: null, order: null, relaxed: [], states };

  const order: string[] = [];
  const relaxed: [string, string][] = [];
  while (mask) {
    const { index } = solve(mask, current);
    const op = ops[index];
    order.push(op.id);
    for (let j = 0; j < ops.length; j++)
      if (mask & before[index] & (1 << j)) relaxed.push([ops[j].id, op.id]);
    mask ^= 1 << index;
    current = op.value;
  }
  return { legal: cost === 0, cost, order, relaxed, states };
}

/** Check a proposed order independently, without trusting the optimizer. */
export function verify(input: unknown, order: unknown): Verification {
  const { initial, ops } = validate(input);
  const invalid = { valid: false, reason: "permutation" } as const;
  if (!list(order) || order.length !== ops.length) return invalid;
  const remaining = new Map(ops.map((op) => [op.id, op]));
  const sequence: Op[] = [];
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    if (typeof id !== "string") return invalid;
    const op = remaining.get(id);
    if (!op) return invalid;
    remaining.delete(id);
    sequence.push(op);
  }
  for (const [i, op] of sequence.entries()) {
    for (let j = i + 1; j < sequence.length; j++)
      if (sequence[j].end <= op.start) return { valid: false, reason: "time" };
  }
  let current = initial;
  for (const op of sequence) {
    if (op.kind === "write") current = op.value;
    else if (op.value !== current) return { valid: false, reason: "value" };
  }
  return { valid: true, reason: "ok" };
}
