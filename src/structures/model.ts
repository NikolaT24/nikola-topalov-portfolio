/** A node ID identifies the same allocation in every frame, even when values repeat. */
type Pointer = number | null;

export interface ListNode {
  readonly id: number;
  readonly value: number;
  readonly next: Pointer;
}

export interface ListFrame {
  readonly nodes: readonly ListNode[];
  readonly prev: Pointer;
  readonly current: Pointer;
  readonly next: Pointer;
  readonly phase: "start" | "save" | "link" | "advance" | "done";
  readonly action: string;
  readonly note: string;
  readonly writes: number;
}

function checkValues(values: readonly number[]) {
  if (!values.every(Number.isFinite)) {
    throw new RangeError("Node values must be finite numbers.");
  }
}

/** Reverse an acyclic list in place. Record the pointers for backward and forward scrubbing. */
export function listTrace(values: readonly number[]): readonly ListFrame[] {
  checkValues(values);
  const nodes = values.map((value, id) => ({
    id,
    value,
    next: id + 1 < values.length ? id + 1 : null,
  }));
  let prev: Pointer = null;
  let current: Pointer = nodes.length ? 0 : null;
  let next: Pointer = null;
  let writes = 0;
  const frames: ListFrame[] = [];

  function record(phase: ListFrame["phase"], action: string, note: string) {
    frames.push({
      nodes: nodes.map((node) => ({ ...node })),
      prev,
      current,
      next,
      phase,
      action,
      note,
      writes,
    });
  }

  record(
    "start",
    "Start at the head",
    current === null
      ? "The input list is empty. The head and both working pointers are null."
      : "Current points to the head. The reversed prefix is empty.",
  );
  while (current !== null) {
    const node = nodes[current];
    next = node.next;
    record(
      "save",
      "Save the successor",
      next === null
        ? node.value + " is the tail. Save null before changing its link."
        : "Save the link from " +
            node.value +
            " to " +
            nodes[next].value +
            " so the suffix stays reachable.",
    );
    node.next = prev;
    writes++;
    record(
      "link",
      "Reverse one link",
      prev === null
        ? node.value + " now points to null. It will be the tail of the result."
        : node.value + " now points back to " + nodes[prev].value + ".",
    );
    prev = current;
    current = next;
    next = null;
    record(
      "advance",
      "Advance the pointers",
      current === null
        ? "The previous pointer holds the new head. The unprocessed suffix is empty."
        : "Previous holds the reversed prefix. Current moves to " +
            nodes[current].value +
            ".",
    );
  }
  record(
    "done",
    "Return the new head",
    prev === null
      ? "The result is an empty list. No links were written."
      : "The head is " +
          nodes[prev].value +
          ". Every original node is reachable in reverse order.",
  );
  return frames;
}

export interface TreeNode {
  readonly id: number;
  readonly value: number;
  readonly left: Pointer;
  readonly right: Pointer;
}

export type TreeOperation = "search" | "insert";

export interface TreeFrame {
  readonly nodes: readonly TreeNode[];
  readonly active: Pointer;
  readonly path: readonly number[];
  readonly phase: "start" | "visit" | "found" | "miss" | "insert" | "duplicate";
  readonly action: string;
  readonly note: string;
  readonly comparisons: number;
}

type MutableTreeNode = { -readonly [K in keyof TreeNode]: TreeNode[K] };
type Branch = "left" | "right";
type Direction = Branch | "equal";
interface Slot {
  match: Pointer;
  parent: Pointer;
  branch: Branch;
}

/** Find either the matching node or the parent and child slot for a new leaf. */
function locate(
  nodes: readonly TreeNode[],
  value: number,
  visit?: (node: TreeNode, direction: Direction) => void,
): Slot {
  let id: Pointer = nodes.length ? 0 : null;
  let parent: Pointer = null;
  let branch: Branch = "left";
  while (id !== null) {
    const node: TreeNode = nodes[id];
    const direction: Direction =
      value === node.value ? "equal" : value < node.value ? "left" : "right";
    visit?.(node, direction);
    if (direction === "equal") return { match: id, parent, branch };
    parent = id;
    branch = direction;
    id = node[direction];
  }
  return { match: null, parent, branch };
}

function attach(nodes: MutableTreeNode[], value: number, slot: Slot): number {
  const id = nodes.length;
  nodes.push({ id, value, left: null, right: null });
  if (slot.parent !== null) nodes[slot.parent][slot.branch] = id;
  return id;
}

/** Count one key comparison per examined node. Building the starting tree is outside the measured operation. */
export function treeTrace(
  values: readonly number[],
  target: number,
  operation: TreeOperation,
): readonly TreeFrame[] {
  checkValues([...values, target]);
  const nodes: MutableTreeNode[] = [];
  for (const value of values) {
    const slot = locate(nodes, value);
    if (slot.match === null) attach(nodes, value, slot);
  }
  const frames: TreeFrame[] = [];
  const path: number[] = [];
  let comparisons = 0;
  function record(
    phase: TreeFrame["phase"],
    active: Pointer,
    action: string,
    note: string,
  ) {
    frames.push({
      nodes: nodes.map((node) => ({ ...node })),
      path: [...path],
      active,
      phase,
      action,
      note,
      comparisons,
    });
  }

  record(
    "start",
    nodes.length ? 0 : null,
    "Start at the root",
    nodes.length
      ? "The first comparison will be with the root, " + nodes[0].value + "."
      : "The tree is empty. Its root pointer is null.",
  );
  const slot = locate(nodes, target, (node, direction) => {
    path.push(node.id);
    comparisons++;
    const note =
      direction === "equal"
        ? "The target equals the current key."
        : target +
          (direction === "left" ? " is smaller than " : " is larger than ") +
          node.value +
          ". Follow its " +
          direction +
          " child.";
    record("visit", node.id, "Compare with " + node.value, note);
  });
  if (slot.match !== null) {
    if (operation === "search")
      record(
        "found",
        slot.match,
        "Key found",
        target + " is stored at this node.",
      );
    else
      record(
        "duplicate",
        slot.match,
        "Keep the existing node",
        target + " is already present. The tree stores each key once.",
      );
  } else if (operation === "search") {
    record(
      "miss",
      null,
      "Key absent",
      slot.parent === null
        ? "The empty tree contains no keys."
        : "The " +
            slot.branch +
            " child of " +
            nodes[slot.parent].value +
            " is null. The search ends here.",
    );
  } else {
    const id = attach(nodes, target, slot);
    path.push(id);
    record(
      "insert",
      id,
      slot.parent === null ? "Create the root" : "Attach a leaf",
      slot.parent === null
        ? target + " becomes the root of the tree."
        : target +
            " becomes the " +
            slot.branch +
            " child of " +
            nodes[slot.parent].value +
            ".",
    );
  }
  return frames;
}
