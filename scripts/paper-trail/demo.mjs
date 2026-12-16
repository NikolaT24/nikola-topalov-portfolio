import {
  evidenceCutoffs,
  evidencePresets,
  runEvidence,
} from "../../src/evidence/model.ts";
import { evaluateEvidence } from "../../src/evidence/evaluation.ts";

const { query } = evidencePresets.find((entry) => entry.id === "delivery");
console.log(query);
for (const snapshot of [
  { stage: "before" },
  { stage: "after" },
  { stage: "after", omit: "GR-118" },
]) {
  const result = runEvidence({ query, mode: "hybrid", ...snapshot });
  const time = evidenceCutoffs[snapshot.stage].slice(11, 16);
  const change = snapshot.omit ? " without " + snapshot.omit : "";
  console.log("\n" + time + " UTC" + change + " | " + result.status);
  console.log(result.answer);
  console.log("Citations:", result.citations.join(", ") || "none");
}

const { modes, k } = evaluateEvidence();
console.log("\nEvaluation on one synthetic order");
for (const [mode, result] of Object.entries(modes)) {
  const { passed, total, recallAtK } = result;
  console.log(
    mode +
      " | " +
      passed +
      "/" +
      total +
      " cases | " +
      recallAtK.found +
      "/" +
      recallAtK.expected +
      " required documents in the top " +
      k,
  );
  if (passed !== total || recallAtK.found !== recallAtK.expected)
    process.exitCode = 1;
}
