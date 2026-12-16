import { listTrace, treeTrace } from "./model.ts";
import { nodeSpeech } from "./notation.ts";

export const listSeed = [7, 2, 9, 4] as const;
export const balanced = [8, 3, 12, 1, 6, 10, 14] as const;
export const ordered = [...balanced].sort((a, b) => a - b);
type ListFrame = ReturnType<typeof listTrace>[number];
type TreeFrame = ReturnType<typeof treeTrace>[number];
type AnyFrame = ListFrame | TreeFrame;

const svg = (width: number, height: number, body: string, label: string) =>
  `<svg class="ds-canvas" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${body}</svg>`;

function listDiagram(
  frame: ListFrame,
  columns: number,
  label: string,
  notation: readonly string[],
) {
  const count = frame.nodes.length;
  const w = Math.max(256, columns * 86 + 42);
  const x = (id: number) => {
    const column = id < columns ? id : 2 * columns - 1 - id;
    return (w - (columns - 1) * 86) / 2 + column * 86;
  };
  const y = (id: number) => (id < columns ? 63 : 166);
  const arrows = frame.nodes
    .map((n) => {
      if (n.next === null) return "";
      const dx = Math.sign(x(n.next) - x(n.id)),
        dy = Math.sign(y(n.next) - y(n.id));
      if (dy) {
        // Shift the vertical return slightly right to clear the node IDs below each cell.
        const ax = x(n.id) + 18,
          start = y(n.id) + dy * 22,
          end = y(n.next) - dy * 25;
        return `<path class="ds-edge" d="M${ax} ${start}V${end}m-4 ${-dy * 6}l4 ${dy * 6}l4 ${-dy * 6}"/>`;
      }
      const start = x(n.id) + dx * 27,
        end = x(n.next) - dx * 30;
      return `<path class="ds-edge" d="M${start} ${y(n.id)}H${end}m${-dx * 6} -4l${dx * 6} 4l${-dx * 6} 4"/>`;
    })
    .join("");
  const nodes = frame.nodes
    .map((n) => {
      const active = frame.current === n.id;
      return `<g transform="translate(${x(n.id)} ${y(n.id)})" class="ds-node ${active ? "ds-active" : ""}"><rect x="-24" y="-19" width="48" height="38" rx="3"/><text y="6" class="ds-key">${n.value}</text><foreignObject class="ds-node-name" x="-26" y="23" width="52" height="27"><div xmlns="http://www.w3.org/1999/xhtml">${notation[n.id]}</div></foreignObject>${active ? '<path class="ds-indicator" d="M-5 -32h10l-5 5z"/>' : ""}</g>`;
    })
    .join("");
  return svg(w, count > columns ? 225 : 120, arrows + nodes, label);
}
export function listDrawing(frame: ListFrame, notation: readonly string[]) {
  const count = frame.nodes.length;
  if (!count)
    return svg(
      256,
      132,
      '<text x="50%" y="50%" class="ds-blank" text-anchor="middle">head = null</text>',
      "Empty linked list",
    );
  const label = frame.nodes
    .map(
      (n) =>
        `${nodeSpeech(n.id)} with value ${n.value} points to ${nodeSpeech(n.next)}`,
    )
    .join(". ");
  const wide = listDiagram(frame, count, label, notation);
  if (count <= 4) return wide;
  return `<div class="ds-wide-list">${wide}</div><div class="ds-compact-list">${listDiagram(frame, 3, label, notation)}</div>`;
}
function registers(frame: ListFrame, notation: readonly string[]) {
  const pairs = [
    ["prev", frame.prev],
    ["curr", frame.current],
    ["saved", frame.next],
  ] as const;
  return `<dl class="ds-registers">${pairs.map(([label, id]) => `<div><dt>${label}</dt><dd>${id === null ? "null" : notation[id]}</dd></div>`).join("")}</dl>`;
}
export function treeDrawing(frame: TreeFrame) {
  const n = frame.nodes.length,
    w = Math.max(295, n * 55 + 18);
  if (!n)
    return svg(
      w,
      150,
      '<text x="50%" y="50%" class="ds-blank" text-anchor="middle">root = null</text>',
      "Empty binary search tree",
    );
  const points = new Map<number, { x: number; y: number }>();
  let order = 0,
    depthMax = 0;
  function place(id: number | null, depth: number) {
    if (id === null) return;
    const node = frame.nodes[id];
    place(node.left, depth + 1);
    points.set(id, {
      x: (w - n * 55) / 2 + 27.5 + order * 55,
      y: 31 + depth * 56,
    });
    order++;
    depthMax = Math.max(depthMax, depth);
    place(node.right, depth + 1);
  }
  place(0, 0);
  const trail = new Set(frame.path);
  const edges = frame.nodes
    .map((node) =>
      [node.left, node.right]
        .map((child) => {
          if (child === null) return "";
          const p = points.get(node.id)!,
            q = points.get(child)!;
          return `<line class="ds-tree-edge ${trail.has(node.id) && trail.has(child) ? "ds-path" : ""}" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;
        })
        .join(""),
    )
    .join("");
  const nodes = frame.nodes
    .map((node) => {
      const p = points.get(node.id)!;
      return `<g class="ds-node ${node.id === frame.active ? "ds-active" : trail.has(node.id) ? "ds-seen" : ""}" transform="translate(${p.x} ${p.y})"><circle r="19"/><text y="6" class="ds-key">${node.value}</text></g>`;
    })
    .join("");
  const value = (id: number | null) =>
    id === null ? "empty" : frame.nodes[id].value;
  const label = frame.nodes
    .map(
      (node) =>
        `${node.value}: left ${value(node.left)}, right ${value(node.right)}`,
    )
    .join(". ");
  return svg(w, depthMax * 56 + 64, edges + nodes, label);
}
const treePath = (frame: TreeFrame) =>
  frame.path.map((id) => frame.nodes[id].value);
export function board(frame: AnyFrame, notation: readonly string[]) {
  const list = "writes" in frame;
  const path = list ? [] : treePath(frame);
  return `<div class="ds-board-head"><span>${list ? "Pointer memory" : "Search path"}</span><strong>${list ? frame.writes : frame.comparisons} ${list ? (frame.writes === 1 ? "link write" : "link writes") : frame.comparisons === 1 ? "comparison" : "comparisons"}</strong></div><div class="ds-plot">${list ? listDrawing(frame, notation) : treeDrawing(frame)}</div>${list ? registers(frame, notation) : `<div class="ds-visits"><span>Path</span><strong>${path.length ? path.join(" → ") : "At the root"}</strong></div>`}`;
}
export function transcript(frames: readonly AnyFrame[]) {
  return `<ol class="ds-log" start="0">${frames.map((frame) => `<li><strong>${frame.action}</strong> ${frame.note}</li>`).join("")}</ol>`;
}
