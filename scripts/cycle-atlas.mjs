import { cycleExperiment } from "../src/structures/cycle.ts";
import { typeset } from "./math.mjs";

export function cycleAtlas() {
  const sizes = [3, 4, 5, 6, 7, 8, 9];
  const sample = cycleExperiment(8, 3);
  const labels = Array.from({ length: 9 }, (_, index) =>
    typeset(`n_{${index}}`),
  );
  const rows = labels.map((label, join) => {
    const cells = sizes.map((size) => {
      if (join >= size) return '<td class="read-void"></td>';
      const { floyd, brent } = cycleExperiment(size, join);
      const f = floyd.detectionReads,
        b = brent.detectionReads;
      const difference = f - b;
      const tone =
        difference < 4 ? 1 : difference < 8 ? 2 : difference < 12 ? 3 : 4;
      return `<td data-heap="${size}" data-join="${join}" data-floyd="${f}" data-brent="${b}" data-tone="${tone}"><span>${difference}</span></td>`;
    });
    return `<tr><th scope="row">${label}</th>${cells.join("")}</tr>`;
  });
  return `<figure class="read-atlas" id="read-atlas" aria-labelledby="read-title"><figcaption><h2 id="read-title">Pointer reads saved</h2><p>Each cell shows how many fewer links Brent follows than Floyd before detecting a cycle. Select a cell to compare.</p><span class="sr">Use the arrow keys to select a cell, then Tab to replay the loop.</span></figcaption><table aria-label="Detection reads saved by Brent, by list size and destination of the last link"><thead><tr><th scope="col">Tail to</th><th colspan="7" scope="colgroup">Nodes in the list</th></tr><tr><td></td>${sizes.map((n) => `<th scope="col">${n}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table><div class="read-bottom"><output id="read-result" aria-live="polite">8 nodes · tail to ${labels[3]}<br>Floyd ${sample.floyd.detectionReads} reads · Brent ${sample.brent.detectionReads}</output><a id="read-replay" href="/engineering/structures/?nodes=8&amp;join=3#cycle">Replay this loop</a></div></figure>`;
}
