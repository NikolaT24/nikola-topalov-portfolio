import {
  clientNames,
  makeSchedule,
  replay,
  stepDescription,
  type ClientCount,
  type Step,
  type Policy,
} from "./concurrency.ts";
import {
  nearLine,
  ordinary,
  orient,
  exactProducts,
  signLabel,
  type Sign,
  type Triangle,
} from "./precision.ts";
import { localizedReading, readingLanguage } from "../language.ts";

export const formatted = (n: number | bigint) =>
  localizedReading(n.toLocaleString("en-US"), readingLanguage());
export const signed = (n: bigint): string => (n > 0n ? "+" : "") + n.toString();
export function traceDiagram(
  steps: Step[],
  through: number,
  clients: ClientCount,
): string {
  const width = 520,
    height = 68 + clients * 43,
    x0 = 90,
    right = 495,
    pitch = (right - x0) / (steps.length - 1);
  const x = (i: number) => x0 + pitch * i,
    y = (id: number) => 48 + id * 43;
  const labels = Array.from(
    { length: clients },
    (_, c) =>
      `<g class="trace-lane"><text x="5" y="${y(c) + 4}">CLIENT ${clientNames[c]}</text><path d="M75 ${y(c)} H506"/></g>`,
  ).join("");
  const numbers = steps
    .map(
      (s, i) =>
        `<g class="trace-index"><path d="M${x(i)} 24v${height - 42}"/><text x="${x(i)}" y="14" text-anchor="middle">${i + 1}</text></g>`,
    )
    .join("");
  const marks = steps
    .map((s, i) => {
      const ink = ["#ff805c", "#8ccbd6", "#e7cc88", "#c4ace9"][s.client];
      const cx = x(i),
        cy = y(s.client);
      const glyph =
        s.phase === "read"
          ? `<circle cx="${cx}" cy="${cy}" r="6" fill="#171c1b"/>`
          : `<path d="M${cx} ${cy - 9}l9 9-9 9-9-9z" fill="${s.accepted ? ink : "#171c1b"}"/>${s.accepted ? "" : `<path d="M${cx - 3} ${cy + 3}l6-6"/>`}`;
      return `<g stroke="${ink}" stroke-width="2.4" opacity="${i < through ? 1 : 0.21}">${glyph}</g>`;
    })
    .join("");
  const cursor =
    through > 0
      ? `<path class="trace-cursor" d="M${x(through - 1)} 23V${height - 15}"/>`
      : "";
  return `<svg class="trace-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Schedule with ${clients} client lanes, ${through} of ${steps.length} events applied">${numbers}${labels}${cursor}${marks}</svg>`;
}
export function raceDisplay(
  steps: Step[],
  through: number,
  n: ClientCount,
): string {
  return `<div class="scope-heading"><span>Reservation trace</span><span>seat A12</span></div>${traceDiagram(steps, through, n)}
  <div class="trace-legend"><span><i class="read-shape"></i>Read</span><span><i class="commit-shape"></i>Commit attempt</span></div>
  ${raceStats(steps[through - 1])}`;
}

/** Keep the outcome readable before the optional trace viewer loads. */
export function raceStats(state: Step | undefined): string {
  const receipts = state?.receipts ?? 0;
  const owner = state?.owner ?? null;
  return `<div class="scope-stats"><div><span>Stored owner</span><strong>${owner === null ? "Free" : "Client " + clientNames[owner]}</strong></div><div><span>Confirmations</span><strong class="${receipts > 1 ? "alert-text" : ""}">${receipts}</strong></div><div><span>Invariant</span><strong class="${receipts > 1 ? "alert-text" : "pass-text"}">${receipts > 1 ? "Broken" : "Holds"}</strong></div></div>`;
}
export function precisionDisplay(points: Triangle): string {
  const value = orient(points),
    [p, q] = exactProducts(points);
  return `<div class="scope-heading"><span>Orientation predicate</span><span>signed determinant</span></div><div class="delta-pair"><div><span>Binary64</span><strong class="${signed(BigInt(value.determinant)).length > 8 ? "long-number" : ""}">${signed(BigInt(value.determinant))}</strong><small>${signLabel(Math.sign(value.determinant) as Sign)}</small></div><div><span>Exact integer</span><strong class="${signed(p - q).length > 8 ? "long-number" : ""}">${signed(p - q)}</strong><small>${signLabel(value.sign)}</small></div></div><div class="kernel-path"><span>Execution path</span><strong>${value.path === "exact" ? "BigInt fallback" : "Certified float sign"}</strong></div>`;
}
export const versionStudy = {
  title: "One seat.",
  italic: "Two futures.",
  file: "persistent.ts",
  description:
    "Fork an earlier booking and change a seat. Inspect the new path, the nodes both versions share, and the seat count in each branch.",
  href: "/engineering/structures/#versions",
  link: "Fork a seat reservation",
} as const;

export const studies = {
  race: {
    file: "seat-race.cpp",
    options: ["Split check", "Atomic claim"],
    title: "Two clients.",
    italic: "One seat.",
    description:
      "Two clients read the same free seat. Change the write operation and watch which reservations each client thinks it owns.",
    href: "/engineering/concurrency/",
    link: "Open the concurrency lab",
  },
  precision: {
    file: "precision.ts",
    options: ["Near-collinear", "Small triangle"],
    title: "Three points.",
    italic: "One lost turn.",
    description:
      "Both floating-point products round to the same number. Change the input and compare the reported turn with an exact integer calculation.",
    href: "/engineering/precision/",
    link: "Open the precision lab",
  },
  structures: {
    title: "Which pointer",
    italic: "finds the loop?",
    file: "cycle.ts",
    options: ["Cycle detection", "Versioned seats"],
    description:
      "The last node links back into the list. Floyd and Brent follow the same links on different schedules. Count how many reads each needs to detect the loop.",
    href: "/engineering/structures/#cycle",
    link: "Compare the cycle detectors",
  },
} as const;
export type Study = keyof typeof studies;
export function homeBoard(
  study: Exclude<Study, "structures">,
  option: number,
): string {
  if (study === "precision")
    return precisionDisplay(option ? ordinary : nearLine(1));
  const policy: Policy = option ? "cas" : "split";
  const steps = replay(2, makeSchedule(2, "reads-first"), policy);
  return raceDisplay(steps, steps.length, 2);
}
export function traceRows(steps: Step[], through: number): string {
  return steps
    .map(
      (s, i) =>
        `<tr class="${i + 1 === through ? "current-step" : ""} ${i >= through ? "pending-step" : ""}"><td>${String(i + 1).padStart(2, "0")}</td><td>${stepDescription(s)}</td><td>${s.owner === null ? "Free" : clientNames[s.owner]}</td><td>${s.receipts}</td></tr>`,
    )
    .join("");
}
