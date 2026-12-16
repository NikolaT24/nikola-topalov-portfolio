import { readLoop } from "./replay.ts";

/** A single tab stop lets keyboard users explore the triangular matrix by row or column. */
export function mountReadAtlas() {
  const cells = Array.from(
    document.querySelectorAll<HTMLTableCellElement>("#read-atlas [data-heap]"),
  );
  const link = document.querySelector<HTMLAnchorElement>("#read-replay");
  const output = document.querySelector<HTMLOutputElement>("#read-result");
  if (!link || !output) return;
  const shared = readLoop(location.search);
  const preset = Array.from(cells).find(
    (cell) =>
      shared &&
      cell.dataset.heap === String(shared.size) &&
      cell.dataset.join === String(shared.entry),
  );
  const keys = new Map<string, HTMLButtonElement>();
  let selected: HTMLButtonElement | undefined;
  function select(button: HTMLButtonElement, cell: HTMLTableCellElement) {
    const address = cell.parentElement?.querySelector("th .tex-inline");
    if (!address) return;
    if (selected) {
      selected.setAttribute("aria-pressed", "false");
      selected.tabIndex = -1;
    }
    selected = button;
    button.tabIndex = 0;
    button.setAttribute("aria-pressed", "true");
    const { heap, join, floyd, brent } = cell.dataset;
    output!.replaceChildren(
      `${heap} nodes · tail to `,
      address.cloneNode(true),
      document.createElement("br"),
      `Floyd ${floyd} reads · Brent ${brent}`,
    );
    link!.href = `/engineering/structures/?nodes=${heap}&join=${join}#cycle`;
  }
  for (const cell of cells) {
    const { heap, join } = cell.dataset;
    const size = Number(heap),
      entry = Number(join);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = cell.textContent;
    button.setAttribute(
      "aria-label",
      `${heap} nodes, tail to n subscript ${entry}, ${button.textContent} ${button.textContent === "1" ? "read" : "reads"} saved`,
    );
    button.setAttribute("aria-pressed", "false");
    button.tabIndex = -1;
    keys.set(`${size}/${entry}`, button);
    cell.replaceChildren(button);
    button.addEventListener("focus", () => select(button, cell));
    button.addEventListener("click", () => select(button, cell));
    button.addEventListener("keydown", (event) => {
      let col = size,
        row = entry;
      switch (event.key) {
        case "ArrowUp":
          row--;
          break;
        case "ArrowDown":
          row++;
          break;
        case "ArrowLeft":
          col--;
          break;
        case "ArrowRight":
          col++;
          break;
        case "Home":
          col = Math.max(3, entry + 1);
          break;
        case "End":
          col = 9;
          break;
        default:
          return;
      }
      event.preventDefault();
      keys.get(`${col}/${row}`)?.focus();
    });
    if (preset ? cell === preset : size === 8 && entry === 3)
      select(button, cell);
  }
}
