import { versionNotation } from "./notation.ts";
import { get } from "../dom.ts";
import { exampleSeatHistory, querySeats, updateSeat } from "./persistent.ts";
import {
  seatOptions,
  seatReadout,
  versionOption,
  versionOptions,
} from "./persistent-view.ts";

export function mountPersistent(): void {
  const section = get("#versions");
  const current = get<HTMLSelectElement>("#seat-version", section);
  const comparison = get<HTMLSelectElement>("#seat-compare", section);
  const seat = get<HTMLSelectElement>("#seat-key", section);
  const commit = get<HTMLButtonElement>("#seat-commit", section);
  const from = get<HTMLSelectElement>("#seat-from", section);
  const to = get<HTMLSelectElement>("#seat-to", section);
  const status = get("[data-seat-status]", section);
  const result = get("[data-seat-result]", section);
  const board = get("[data-seat-board]", section);
  let history = exampleSeatHistory();
  let interval = [Number(from.value), Number(to.value)] as const;

  const rich =
    "HTMLSelectedContentElement" in window &&
    CSS.supports("appearance", "base-select");
  if (rich) {
    for (const select of [current, comparison]) {
      const initial = Number(select.value);
      select.classList.add("cy-math-picker");
      select.innerHTML =
        '<button type="button" class="cy-selected" tabindex="-1"><selectedcontent></selectedcontent></button>' +
        versionOptions(history, initial, true);
    }
  }

  function setAction() {
    const key = Number(seat.value);
    const reserved =
      querySeats(history[Number(current.value)].root, key, key).sum > 0;
    commit.textContent = `${reserved ? "Release" : "Reserve"} seat ${key}`;
  }
  function draw() {
    const version = history[Number(current.value)];
    const other = history[Number(comparison.value)];
    const readout = seatReadout(version, other, ...interval);
    board.innerHTML = readout.board;
    result.innerHTML = readout.result;
    from.value = String(interval[0]);
    to.value = String(interval[1]);
    to.removeAttribute("aria-invalid");
  }
  function syncSeat() {
    seat.innerHTML = seatOptions(
      Number(seat.value),
      history[Number(current.value)].root,
    );
    setAction();
  }
  current.addEventListener("change", () => {
    const version = history[Number(current.value)];
    comparison.value = String(version.parent ?? version.id);
    status.innerHTML =
      version.parent === null
        ? `${versionNotation(0)} is the opening plan. A change here creates another branch.`
        : `Viewing ${versionNotation(version.id)}, branched from ${versionNotation(version.parent)}. A change here creates a child of ${versionNotation(version.id)}.`;
    syncSeat();
    draw();
  });
  comparison.addEventListener("change", draw);
  seat.addEventListener("change", setAction);
  commit.addEventListener("click", () => {
    const id = Number(current.value),
      key = Number(seat.value);
    const reserved = querySeats(history[id].root, key, key).sum > 0;
    const update = updateSeat(history, id, key, !reserved);
    history = update.history;
    for (const select of [current, comparison]) {
      select.insertAdjacentHTML(
        "beforeend",
        versionOption(update.version, null, rich),
      );
    }
    current.value = String(update.version.id);
    comparison.value = String(id);
    status.innerHTML = `Created ${versionNotation(update.version.id)} from ${versionNotation(id)}. Seat ${key} ${reserved ? "released" : "reserved"}. Copied ${update.version.copiedIds.length} nodes and reused ${update.version.sharedCount}. ${versionNotation(id)} is still available.`;
    syncSeat();
    draw();
  });
  get("#seat-query-form", section).addEventListener("submit", (event) => {
    event.preventDefault();
    const first = Number(from.value),
      last = Number(to.value);
    if (first > last) {
      to.setAttribute("aria-invalid", "true");
      result.textContent =
        "The ending seat must be at or after the starting seat.";
      to.focus();
      return;
    }
    interval = [first, last];
    draw();
  });
}
