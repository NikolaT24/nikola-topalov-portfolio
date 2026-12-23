// Use the same alignment and relative pitch transfer as Light in the studio.
// The web edition reuses the synthetic fourth prompt's Bulgarian rendering.
import {
  HOP,
  sec,
  lines,
  prepare,
  features,
  spectrum,
  compare,
  clamp,
} from "./speech.mjs";
import { regionalScores } from "./regions.mjs";
import { followIntonation } from "./intonation.mjs";

export function reflect(raw, light, bank, timing) {
  const x = prepare(raw);
  const input = features(x, spectrum(x));
  const { best, scores } = compare(input, bank, 4);
  if (!scores.length) return { en: x, bg: light, regional: null };
  const { ref, map } = best;
  const times = timing.times[best.key];
  const cuts = lines[3].enCuts.map((word) => {
    const k = clamp(
      Math.round((times[word] / sec - ref.start) / 2),
      0,
      map.length - 1,
    );
    return Math.round(map[k] * HOP);
  });
  cuts[0] = input.start * HOP;
  cuts[cuts.length - 1] = input.end * HOP;
  // Scale by decoded duration to accommodate MP3 decoder padding.
  const length = timing.output.at(-1)[1];
  const regions = timing.output.map((span, i) => ({
    input: cuts.slice(i, i + 2),
    output: span.map((t) => Math.round((t * light.length) / length)),
    usable: cuts[i + 1] - cuts[i] >= 3 * HOP,
  }));
  const { audio, applied } = followIntonation(x, light, regions);
  return {
    en: x,
    bg: light,
    pitch: applied ? audio : null,
    regional: regionalScores(scores, 4),
    scores,
  };
}
