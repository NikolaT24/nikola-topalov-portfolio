import type { ListNode } from "./model.ts";

type Address = number | null;
type Register = "first" | "second";

export interface CycleFrame {
  readonly phase: "detect" | "recover" | "done";
  readonly action: string;
  readonly first: Address;
  readonly second: Address;
  readonly reads: number;
  readonly edge: { pointer: Register; from: number; to: Address } | null;
}

export interface CycleRun {
  readonly frames: readonly CycleFrame[];
  readonly entry: Address;
  readonly period: number;
  readonly detectionReads: number;
  readonly recoveryReads: number;
}

export interface CycleExperiment {
  readonly nodes: readonly ListNode[];
  readonly floyd: CycleRun;
  readonly brent: CycleRun;
}

function address(id: Address): string {
  return id === null ? "null" : "n" + id;
}

/** All successor reads go through move; copying an address between registers is free. */
class Cursor {
  readonly nodes: readonly ListNode[];
  readonly head: Address;
  first: Address;
  second: Address;
  phase: CycleFrame["phase"] = "detect";
  reads = 0;
  readonly frames: CycleFrame[] = [];

  constructor(nodes: readonly ListNode[]) {
    this.nodes = nodes;
    this.head = nodes.length ? 0 : null;
    this.first = this.head;
    this.second = this.head;
    this.record("Set both pointers to the head.");
  }

  record(action: string, edge: CycleFrame["edge"] = null) {
    this.frames.push({
      phase: this.phase,
      action,
      first: this.first,
      second: this.second,
      reads: this.reads,
      edge,
    });
  }

  move(pointer: Register, name: string) {
    const from = this[pointer];
    if (from === null) throw new Error("Cannot read next from a null address.");
    const to = this.nodes[from].next;
    this[pointer] = to;
    this.reads++;
    this.record(
      name + " reads n" + from + ".next and reaches " + address(to) + ".",
      {
        pointer,
        from,
        to,
      },
    );
  }

  finish(
    entry: Address,
    period: number,
    detectionReads = this.reads,
  ): CycleRun {
    this.phase = "done";
    this.record(
      entry === null
        ? "The chain terminates."
        : "Entry " +
            address(entry) +
            " repeats every " +
            period +
            (period === 1 ? " link." : " links."),
    );
    return {
      frames: this.frames,
      entry,
      period,
      detectionReads,
      recoveryReads: this.reads - detectionReads,
    };
  }
}

function floyd(nodes: readonly ListNode[]): CycleRun {
  const cursor = new Cursor(nodes);
  while (cursor.second !== null) {
    cursor.move("second", "Fast");
    if (cursor.second === null) break;
    cursor.move("second", "Fast");
    cursor.move("first", "Slow");
    if (cursor.first !== cursor.second) continue;

    const detectionReads = cursor.reads;
    cursor.record(
      "After a full round, the pointers coincide at " +
        address(cursor.first) +
        ".",
    );
    cursor.phase = "recover";
    cursor.first = cursor.head;
    cursor.record(
      "Reset the first pointer to the head. Walk both one link per round.",
    );
    while (cursor.first !== cursor.second) {
      cursor.move("first", "First pointer");
      cursor.move("second", "Second pointer");
    }
    const entry = cursor.first;
    cursor.record(
      "Keep the first pointer at the entry. Count one full circuit with the second.",
    );
    let period = 0;
    do {
      cursor.move("second", "Second pointer");
      period++;
    } while (cursor.second !== entry);
    return cursor.finish(entry, period, detectionReads);
  }
  cursor.record("The fast pointer reached null. There is no cycle.");
  return cursor.finish(null, 0);
}

function brent(nodes: readonly ListNode[]): CycleRun {
  const cursor = new Cursor(nodes);
  if (cursor.head === null) return cursor.finish(null, 0);
  let window = 1;
  let period = 0;
  while (cursor.second !== null) {
    if (period === window) {
      cursor.first = cursor.second;
      window *= 2;
      period = 0;
      cursor.record(
        "Move the checkpoint to " +
          address(cursor.first) +
          ". Double the window to " +
          window +
          " reads.",
      );
    }
    cursor.move("second", "Runner");
    period++;
    if (cursor.first !== cursor.second) continue;

    const detectionReads = cursor.reads;
    cursor.record(
      "The runner returns to its checkpoint after " +
        period +
        (period === 1 ? " link." : " links."),
    );
    cursor.phase = "recover";
    cursor.first = cursor.head;
    cursor.second = cursor.head;
    cursor.record(
      "Reset both pointers to the head. Give the second a lead of one period.",
    );
    for (let i = 0; i < period; i++) cursor.move("second", "Lead pointer");
    while (cursor.first !== cursor.second) {
      cursor.move("first", "Following pointer");
      cursor.move("second", "Lead pointer");
    }
    return cursor.finish(cursor.first, period, detectionReads);
  }
  cursor.record("The runner reached null. There is no cycle.");
  return cursor.finish(null, 0);
}

/** Run both algorithms on the same immutable successor table. Payloads deliberately repeat. */
export function cycleExperiment(size = 8, join: Address = 3): CycleExperiment {
  const payloads = [7, 11, 7, 5, 11, 2, 7, 5, 2];
  if (!Number.isInteger(size) || size < 0 || size > payloads.length)
    throw new RangeError("List size must be an integer from 0 to 9.");
  if (join !== null && (!Number.isInteger(join) || join < 0 || join >= size))
    throw new RangeError("The tail must point to an existing address or null.");
  const nodes = payloads.slice(0, size).map((value, id) => ({
    id,
    value,
    next: id + 1 < size ? id + 1 : join,
  }));
  return { nodes, floyd: floyd(nodes), brent: brent(nodes) };
}
