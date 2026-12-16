import { versionNotation, versionText } from "./notation.ts";
import {
  compareSeats,
  exampleSeatHistory,
  querySeats,
  seatCount,
  type SeatNode,
  type SeatVersion,
} from "./persistent.ts";

const seats = Array.from({ length: seatCount }, (_, index) => index + 1);

export function versionOption(
  version: SeatVersion,
  selected: number | null,
  typeset = false,
) {
  const change =
    version.parent === null
      ? "Opening"
      : `${version.occupied ? "Reserve" : "Release"} ${version.seat}`;
  const label = typeset
    ? `<span aria-hidden="true">${versionNotation(version.id)} · ${change}</span><span class="sr">V subscript ${version.id} · ${change}</span>`
    : `${versionText(version.id)} · ${change}`;
  return `<option value="${version.id}"${version.id === selected ? " selected" : ""}>${label}</option>`;
}

export function versionOptions(
  history: readonly SeatVersion[],
  selected: number,
  typeset = false,
) {
  return history
    .map((version) => versionOption(version, selected, typeset))
    .join("");
}

export function seatOptions(selected: number, root?: SeatNode) {
  return seats
    .map((seat) => {
      const status = root
        ? querySeats(root, seat, seat).sum
          ? " · reserved"
          : " · free"
        : "";
      return `<option value="${seat}"${seat === selected ? " selected" : ""}>${seat}${status}</option>`;
    })
    .join("");
}

function intervalLabel(node: SeatNode) {
  return node.lo === node.hi ? String(node.lo) : `${node.lo}–${node.hi}`;
}

function allocationDiagram(
  version: SeatVersion,
  other: SeatVersion,
  covered: readonly string[],
) {
  const edges: string[] = [],
    marks: string[] = [];
  const levels = [33, 99, 165, 226];
  function visit(node: SeatNode, peer: SeatNode, level: number) {
    const x = ((node.lo + node.hi - 1) * 100) / (2 * seatCount);
    const y = levels[level];
    const isShared = node === peer;
    if (node.left && node.right && peer.left && peer.right) {
      for (const [child, comparison] of [
        [node.left, peer.left],
        [node.right, peer.right],
      ]) {
        const childX = ((child.lo + child.hi - 1) * 100) / (2 * seatCount);
        edges.push(
          `<line class="${child === comparison ? "pt-edge" : "pt-edge pt-edge-diff"}" x1="${x}%" y1="${y}" x2="${childX}%" y2="${levels[level + 1]}"/>`,
        );
        visit(child, comparison, level + 1);
      }
    }
    const leaf = node.lo === node.hi;
    const subtotal = covered.includes(node.id);
    const ring = !subtotal
      ? ""
      : `<rect class="pt-subtotal" x="${leaf ? -16 : -29}" y="-24" width="${leaf ? 32 : 58}" height="48" rx="${leaf ? 8 : 13}"/>`;
    const shape = leaf
      ? '<path class="pt-node" d="M-9-12Q-9-17-4-17H4Q9-17 9-12V1H11Q13 1 13 3V9Q13 12 10 12H-10Q-13 12-13 9V3Q-13 1-11 1H-9Z"/><path class="pt-seam" d="M-9 5H9"/>'
      : '<rect class="pt-node" x="-25" y="-19" width="50" height="38" rx="8"/>';
    const labels = leaf
      ? `<text class="pt-leaf-value" y="0">${node.sum}</text><text class="pt-seat-no" y="31">${node.lo}</text>`
      : `<text class="pt-node-value" y="-1">${node.sum}</text><text class="pt-interval" y="13">${intervalLabel(node)}</text>`;
    marks.push(
      `<svg x="${x}%" y="${y}" width="1" height="1" overflow="visible"><g class="${isShared ? "pt-shared" : "pt-distinct"}">${ring}${shape}${labels}</g></svg>`,
    );
  }
  visit(version.root, other.root, 0);
  const reserved = seats.filter(
    (seat) => querySeats(version.root, seat, seat).sum,
  );
  const summary = reserved.length ? reserved.join(", ") : "none";
  return `<svg class="pt-graphic" width="100%" height="270" role="img" aria-label="Reservation index for snapshot ${version.id}, compared with snapshot ${other.id}. Reserved seats: ${summary}.">${edges.join("")}${marks.join("")}</svg>`;
}

export function seatReadout(
  version: SeatVersion,
  other: SeatVersion,
  from: number,
  to: number,
) {
  const diff = compareSeats(other.root, version.root);
  const query = querySeats(version.root, from, to);
  const peer = querySeats(other.root, from, to);
  const changed = diff.changedSeats.length
    ? diff.changedSeats.map((seat) => "#" + seat).join(", ")
    : "none";
  const extent = to - from + 1;
  const rootCount = 2 * seatCount - 1;
  return {
    board: `<header class="pt-plot-head"><div><strong>${versionNotation(version.id)}</strong> <span>against ${versionNotation(other.id)}</span></div><span>${version.root.sum} / 8 reserved</span></header>
      ${allocationDiagram(version, other, query.coveredIds)}
      <div class="pt-legend"><span><i class="pt-key-new"></i>Different node</span><span><i class="pt-key-shared"></i>Shared node</span><span><i class="pt-key-query"></i>Query subtotal</span></div>
      <dl class="pt-counters"><div><dt>Different nodes</dt><dd data-seat-count="distinct">${rootCount - diff.sharedNodes}</dd></div><div><dt>Shared nodes</dt><dd data-seat-count="shared">${diff.sharedNodes}</dd></div><div><dt>Seats changed</dt><dd>${changed}</dd></div></dl>`,
    result: `<strong>${query.sum} of ${extent} ${extent === 1 ? "seat" : "seats"} reserved</strong><span>${versionNotation(version.id)} · seats ${from}–${to}. ${versionNotation(other.id)} has ${peer.sum} in the same interval. Read ${query.visitedIds.length} ${query.visitedIds.length === 1 ? "node" : "nodes"} and used ${query.coveredIds.length} ${query.coveredIds.length === 1 ? "subtotal" : "subtotals"}.</span>`,
  };
}

export function persistentSection(): string {
  const history = exampleSeatHistory();
  const version = history[2];
  const initial = seatReadout(version, history[0], 3, 4);
  return `<section class="pt-lab" id="versions" aria-labelledby="pt-title"><div class="wrap">
    <header class="pt-intro"><div><p class="pt-kicker">Persistent segment tree</p><h2 id="pt-title">Fork the <em>seating plan.</em></h2></div><p>Two bookings start from the same eight-seat plan. One takes seat 4, the other seat 6. Both branches have three reservations. Can you tell them apart with a single range query?</p></header>
    <div class="pt-desk"><div class="pt-stage"><div data-seat-board>${initial.board}</div><p class="pt-caption">Each node stores the number of reservations in its interval. The seats at the bottom show 0 for free and 1 for reserved. Matching nodes in two versions point to the same allocation.</p></div>
    <div class="pt-inspector"><div class="pt-editor js-only">
      <fieldset><legend>Compare snapshots</legend><div class="pt-pair"><label>View snapshot<select id="seat-version">${versionOptions(history, 2)}</select></label><label>Compare with<select id="seat-compare">${versionOptions(history, 0)}</select></label></div></fieldset>
      <fieldset><legend>Branch from this snapshot</legend><div class="pt-action"><label>Seat to change<select id="seat-key">${seatOptions(4, version.root)}</select></label><button id="seat-commit" type="button">Reserve seat 4</button></div><p data-seat-status role="status" aria-atomic="true">${versionNotation(1)} and ${versionNotation(2)} both branch from ${versionNotation(0)}. Choose ${versionNotation(1)} under Compare with to test the two bookings.</p></fieldset>
    </div><div class="pt-query"><h3>Count an interval</h3><form id="seat-query-form" class="js-only"><div class="pt-action"><div class="pt-pair"><label>From seat<select id="seat-from">${seatOptions(3)}</select></label><label>To seat<select id="seat-to">${seatOptions(4)}</select></label></div><button id="seat-query" type="submit">Run query</button></div></form><p data-seat-result aria-live="polite" aria-atomic="true">${initial.result}</p></div>
    <a class="pt-source" href="/source/persistent.ts">Read the tree implementation</a></div></div></div></section>`;
}
