import { cycleAtlas } from "./cycle-atlas.mjs";
import { cycleSection } from "../src/structures/cycle-view.ts";
import { persistentSection } from "../src/structures/persistent-view.ts";
import { inline, typeset } from "./math.mjs";
import { chapterNavigation, page } from "./layout.mjs";
import { listTrace, treeTrace } from "../src/structures/model.ts";
import {
  balanced,
  ordered,
  listSeed,
  board,
  transcript,
} from "../src/structures/views.ts";

const nodeNotation = Array.from({ length: 9 }, (_, i) => typeset(`n_{${i}}`));

function player(kind, label, frames) {
  const first = frames[0];
  return `<div class="ds-player" data-player="${kind}" role="group" aria-label="${label} step viewer">
    <div class="ds-board" data-board>${board(first, nodeNotation)}</div>
    <div class="ds-description" aria-live="polite" aria-atomic="true"><div class="ds-phase"><span data-position>Step 0 / ${frames.length - 1}</span><h3 data-action>${first.action}</h3></div><p data-note>${first.note}</p></div>
    <div class="ds-transport js-only">
      <input type="range" data-cursor aria-label="${label} step" min="0" max="${frames.length - 1}" value="0">
      <button type="button" class="ds-prev" data-prev disabled aria-label="Previous ${kind} step">Previous</button>
      <button type="button" class="ds-next" data-next aria-label="Next step in ${kind}">Next step</button>
    </div>
    <div class="ds-permalink"><a data-step-link href="/engineering/structures/#${kind}">Link to this step</a></div><noscript><p class="ds-static">The figure shows the starting state of the sample run. Open the full trace for every step.</p></noscript>
    <details class="ds-transcript"><summary>Read the full trace</summary><div data-log>${transcript(frames)}</div></details>
  </div>`;
}
export function structuresPage() {
  const linked = listTrace(listSeed),
    tree = treeTrace(balanced, 10, "search");
  const chainCost = treeTrace(ordered, 10, "search").at(-1).comparisons;
  const balancedCost = tree.at(-1).comparisons;
  return page({
    title: "Data Structures Lab — Nikola Topalov",
    description:
      "Compare Floyd and Brent on a linked list with a loop. Fork a reservation index, trace range queries and inspect the tree nodes shared by two versions.",
    path: "/engineering/structures/",
    active: "Engineering",
    type: "article",
    body: `<main id="main" class="ds-page"><div class="ds-head pointer-cover"><div class="wrap">
      <nav class="case-bread" aria-label="Breadcrumb"><a href="/#bench">Engineering bench</a><span>/</span><span>Data structures</span></nav>
      <div class="pointer-spread"><div><h1>Pointer <em>lab.</em></h1><p class="pointer-lede">A linked list can hide a loop. Two versions of a booking can share the same memory. Follow the reads, then change one link or one seat and see what moves.</p><div class="pointer-choices"><a href="#cycle">Race two detectors</a><a href="#versions">Fork a booking</a></div></div>${cycleAtlas()}</div></div></div>
      ${chapterNavigation("Inside the data structures lab", [
        ["#cycle", "Cycle detection"],
        ["#versions", "Persistent trees"],
        ["#list", "List reversal"],
        ["#tree", "Binary search tree"],
        ["#checks", "Verification"],
      ])}
      <template id="cy-node-notation">${nodeNotation.join("")}</template>
      ${cycleSection(nodeNotation)}
      ${persistentSection()}
      <section id="list" aria-labelledby="ds-list-title" class="ds-lab"><div class="wrap ds-layout"><div class="ds-controls">
        <p class="ds-kicker">Singly linked list</p><h2 id="ds-list-title">Reverse the links.</h2><p>Each node stays in place. Save the next node before turning its link back toward the head.</p>
        <form class="ds-form js-only" id="ds-list-form"><label for="ds-values">Node values</label><input id="ds-values" name="values" type="text" autocomplete="off" spellcheck="false" maxlength="70" value="${listSeed.join(", ")}" aria-describedby="ds-list-hint ds-list-error"><span id="ds-list-hint">Up to six integers from −99 to 99. Leave blank for an empty list.</span>
        <button type="submit">Load list</button><p class="ds-error" id="ds-list-error" role="status"></p></form>
        <div class="ds-fact"><h3>What to watch</h3><p><code>prev</code> heads the reversed prefix. <code>curr</code> heads the remaining suffix at the start of each iteration. Node labels stay fixed even when two values match.</p></div></div>
        ${player("list", "Linked list", linked)}</div></section>
      <section id="tree" aria-labelledby="ds-tree-title" class="ds-lab"><div class="wrap ds-layout"><div class="ds-controls"><p class="ds-kicker">Binary search tree</p><h2 id="ds-tree-title">Follow the key.</h2><p>Compare a key at each fork. Smaller keys go left and larger keys go right. An empty child ends a search or gives a new key its place.</p>
        <form class="ds-form js-only" id="ds-tree-form"><div class="ds-field-pair"><div><label for="ds-shape">Tree shape</label><select id="ds-shape" name="shape"><option value="balanced">Balanced</option><option value="chain">Right chain</option></select></div><div><label for="ds-operation">Operation</label><select id="ds-operation" name="operation"><option value="search">Search</option><option value="insert">Insert</option></select></div></div>
        <label for="ds-target">Target key</label><input name="key" id="ds-target" type="number" step="1" min="-99" max="99" inputmode="numeric" value="10" required><span>Each run starts with the same seven keys.</span><button type="submit">Run operation</button></form>
        <div class="ds-fact"><h3>Cost follows height</h3><p>Finding 10 takes ${balancedCost} comparisons in the balanced tree and ${chainCost} in the chain. For ${inline`n`} keys, a search takes ${inline`O(\log n)`} time in a balanced tree. In a chain, it can take ${inline`O(n)`}.</p></div></div>
        ${player("tree", "Binary search tree", tree)}</div></section>
      <section id="checks" class="ds-foot" aria-labelledby="ds-check-title"><div class="wrap ds-check"><div><p class="ds-kicker">Implementation &amp; tests</p><h2 id="ds-check-title">How do you know the trace is right?</h2><p>A reference traversal records every visited address and checks both cycle detectors. For the booking tree, a plain array independently counts the occupied seats in every interval. A separate identity check catches a copied subtree even when its values match.</p></div><div class="ds-check-evidence"><dl><div><dt>Lists checked by address</dt><dd>364</dd></div><div><dt>Linked-list topologies</dt><dd>55</dd></div><div><dt>Seat-range queries</dt><dd>9,216</dd></div><div><dt>Reserve or release attempts</dt><dd>4,096</dd></div></dl><p>The native C++ suite also checks reversed node addresses and all 24 insertion orders for four distinct keys. Download the kit to run the same checks locally.</p><div class="ds-sources"><a class="text-link" href="/downloads/structures-reference.cpp" download>Download the C++20 checks</a><a class="text-link" href="/downloads/engineering-labs.zip" download>Download the verification kit</a><a class="text-link" href="/source/structures.ts">Inspect the TypeScript</a></div></div></div></section></main>`,
  });
}
