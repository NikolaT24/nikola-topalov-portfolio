import { indexedNotation, versionNotation } from "../structures/notation.ts";
import { cycleExperiment } from "../structures/cycle.ts";
import { exampleSeatHistory, querySeats } from "../structures/persistent.ts";

/** Each preview runs the fixture visitors can inspect in the full experiment. */
export function structurePreview(showVersions: boolean): string {
  if (showVersions) {
    const [, first, second] = exampleSeatHistory();
    return `<div class="scope-heading"><span>Reservation snapshots</span><span>fork from ${versionNotation(0)}</span></div>
      <div class="delta-pair"><div><span>${versionNotation(first.id)} · seats 3–4</span><strong>${querySeats(first.root, 3, 4).sum}</strong><small>occupied</small></div><div><span>${versionNotation(second.id)} · seats 3–4</span><strong>${querySeats(second.root, 3, 4).sum}</strong><small>occupied</small></div></div>
      <div class="kernel-path"><span>${versionNotation(second.id)} vs. ${versionNotation(0)}</span><strong>${second.copiedIds.length} nodes copied · ${second.sharedCount} shared</strong></div>`;
  }
  const { nodes, floyd, brent } = cycleExperiment(8, 3);
  return `<div class="scope-heading"><span>Loop detection</span><span>${nodes.length} nodes</span></div>
    <div class="delta-pair"><div><span>Floyd</span><strong>${floyd.detectionReads}</strong><small>pointer reads</small></div><div><span>Brent</span><strong>${brent.detectionReads}</strong><small>pointer reads</small></div></div>
    <div class="kernel-path"><span>Loop found</span><strong>Entry ${floyd.entry === null ? "null" : indexedNotation("n", floyd.entry)} · period ${floyd.period}</strong></div>`;
}
