/** A persistent segment tree. Each node stores the occupied seat count in [lo, hi]. */
export interface SeatNode {
  readonly id: string;
  readonly lo: number;
  readonly hi: number;
  readonly sum: number;
  readonly left: SeatNode | null;
  readonly right: SeatNode | null;
}

export interface SeatVersion {
  readonly id: number;
  readonly parent: number | null;
  readonly root: SeatNode;
  readonly seat: number | null;
  readonly occupied: boolean | null;
  /** New node IDs, in root-to-leaf order for a seat edit. */
  readonly copiedIds: readonly string[];
  readonly sharedCount: number;
}

export const seatCount = 8;

function checkSeat(value: number) {
  if (!Number.isInteger(value) || value < 1 || value > seatCount) {
    throw new RangeError(`Seat must be an integer from 1 to ${seatCount}.`);
  }
}

// A full binary tree with k leaves contains k leaves and k − 1 internal nodes.
function subtreeSize(node: SeatNode) {
  return 2 * (node.hi - node.lo + 1) - 1;
}

function node(
  version: number,
  lo: number,
  hi: number,
  sum: number,
  left: SeatNode | null,
  right: SeatNode | null,
): SeatNode {
  return Object.freeze({
    id: `v${version}:${lo}-${hi}`,
    lo,
    hi,
    sum,
    left,
    right,
  });
}

export function createSeatHistory(
  occupied: readonly number[] = [],
): readonly SeatVersion[] {
  occupied.forEach(checkSeat);
  const reserved = new Set(occupied);
  const allocated: string[] = [];
  function build(lo: number, hi: number): SeatNode {
    const mid = Math.floor((lo + hi) / 2);
    const left = lo < hi ? build(lo, mid) : null;
    const right = lo < hi ? build(mid + 1, hi) : null;
    const sum = left && right ? left.sum + right.sum : Number(reserved.has(lo));
    const result = node(0, lo, hi, sum, left, right);
    allocated.push(result.id);
    return result;
  }
  const root = build(1, seatCount);
  return Object.freeze([
    Object.freeze({
      id: 0,
      parent: null,
      root,
      seat: null,
      occupied: null,
      copiedIds: Object.freeze(allocated),
      sharedCount: 0,
    }),
  ]);
}

export function updateSeat(
  history: readonly SeatVersion[],
  parentId: number,
  seat: number,
  occupied: boolean,
): { history: readonly SeatVersion[]; version: SeatVersion; changed: boolean } {
  checkSeat(seat);
  if (
    !Number.isInteger(parentId) ||
    parentId < 0 ||
    parentId >= history.length
  ) {
    throw new RangeError("Choose an existing version.");
  }
  if (typeof occupied !== "boolean")
    throw new TypeError("Occupancy must be a boolean.");
  const parent = history[parentId];
  const siblings: SeatNode[] = [];
  let cursor = parent.root;
  while (cursor.left && cursor.right) {
    if (seat <= cursor.left.hi) {
      siblings.push(cursor.right);
      cursor = cursor.left;
    } else {
      siblings.push(cursor.left);
      cursor = cursor.right;
    }
  }
  if (cursor.sum === Number(occupied)) {
    return { history, version: parent, changed: false };
  }

  const id = history.length;
  let changed = node(id, seat, seat, Number(occupied), null, null);
  const copied = [changed.id];
  // Rebuild only ancestors of the edited leaf, reusing each sibling by reference.
  for (const sibling of siblings.reverse()) {
    const changedOnLeft = changed.hi < sibling.lo;
    const left = changedOnLeft ? changed : sibling;
    const right = changedOnLeft ? sibling : changed;
    changed = node(id, left.lo, right.hi, left.sum + right.sum, left, right);
    copied.push(changed.id);
  }
  const version: SeatVersion = Object.freeze({
    id,
    parent: parentId,
    root: changed,
    seat,
    occupied,
    copiedIds: Object.freeze(copied.reverse()),
    sharedCount: subtreeSize(changed) - copied.length,
  });
  return {
    history: Object.freeze([...history, version]),
    version,
    changed: true,
  };
}

/** Two independent bookings descend from the same two-seat baseline. */
export function exampleSeatHistory(): readonly SeatVersion[] {
  const base = createSeatHistory([2, 7]);
  const first = updateSeat(base, 0, 4, true).history;
  return updateSeat(first, 0, 6, true).history;
}

/** The query reads only overlapping intervals and stops at each fully covered one. */
export function querySeats(root: SeatNode, lo: number, hi: number) {
  checkSeat(lo);
  checkSeat(hi);
  if (lo > hi || lo < root.lo || hi > root.hi) {
    throw new RangeError("Choose an inclusive range within this tree.");
  }
  const visitedIds: string[] = [];
  const coveredIds: string[] = [];
  function visit(current: SeatNode): number {
    visitedIds.push(current.id);
    if (lo <= current.lo && current.hi <= hi) {
      coveredIds.push(current.id);
      return current.sum;
    }
    let sum = 0;
    if (current.left && lo <= current.left.hi) sum += visit(current.left);
    if (current.right && current.right.lo <= hi) sum += visit(current.right);
    return sum;
  }
  return { sum: visit(root), visitedIds, coveredIds };
}

/** Identity skips entire shared subtrees, including intervals with a nonzero sum. */
export function compareSeats(before: SeatNode, after: SeatNode) {
  if (before.lo !== after.lo || before.hi !== after.hi) {
    throw new RangeError("Compare trees covering the same seats.");
  }
  const changedSeats: number[] = [];
  const sharedSubtrees: string[] = [];
  let sharedNodes = 0;
  function compare(a: SeatNode, b: SeatNode) {
    if (a === b) {
      sharedSubtrees.push(a.id);
      sharedNodes += subtreeSize(a);
      return;
    }
    if (a.left && a.right && b.left && b.right) {
      compare(a.left, b.left);
      compare(a.right, b.right);
    } else if (a.sum !== b.sum) {
      changedSeats.push(a.lo);
    }
  }
  compare(before, after);
  return { changedSeats, sharedSubtrees, sharedNodes };
}
