import { evidencePresets, runEvidence, type EvidenceRequest } from "./model.ts";

export type Topic = (typeof evidencePresets)[number]["id"];
export type Snapshot = EvidenceRequest["stage"];
export const languages = ["en", "de"] as const;
export const methods = ["keyword", "hybrid"] as const;

/** The translations are fixed. Only the query language and retrieval policy vary
 * within a snapshot. Keep the actual top-three ranking even for abstentions. */
export function compareQuestions(topic: Topic, stage: Snapshot) {
  const preset = evidencePresets.find((row) => row.id === topic);
  if (!preset || !["before", "after"].includes(stage))
    throw new RangeError("Invalid comparison");
  return languages.map((language) => {
    const query = language === "en" ? preset.query : preset[language];
    const runs = methods.map((mode) => {
      const { ranked, citations, status } = runEvidence({ query, stage, mode });
      return {
        mode,
        status,
        citations,
        matches: ranked.slice(0, 3).map((hit) => hit.id),
      };
    });
    return { language, query, runs };
  });
}
