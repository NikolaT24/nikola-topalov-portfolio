/** Finite model: each client observes one seat and attempts one commit, in program order. */
export type Policy = "split" | "cas";
export type Pattern = "reads-first" | "serial" | "reverse";
export type ClientCount = 2 | 3 | 4;
export const clientNames = ["A", "B", "C", "D"] as const;
export type Step = {
  client: number;
  phase: "read" | "commit";
  seen: number | null;
  owner: number | null;
  accepted: boolean;
  receipts: number;
};
export type Exploration = {
  total: number;
  violations: number;
  maxReceipts: number;
  firstWitness: number[] | null;
};
function validCount(n: number): asserts n is ClientCount {
  if (!Number.isInteger(n) || n < 2 || n > 4)
    throw new RangeError("Choose two to four clients.");
}
export function makeSchedule(n: ClientCount, pattern: Pattern): number[] {
  validCount(n);
  const clients = Array.from({ length: n }, (_, i) => i);
  if (pattern === "serial") return clients.flatMap((i) => [i, i]);
  return clients.concat(
    pattern === "reverse" ? [...clients].reverse() : clients,
  );
}
export function replay(
  n: ClientCount,
  schedule: readonly number[],
  policy: Policy,
): Step[] {
  validCount(n);
  if (schedule.length !== 2 * n || (policy !== "split" && policy !== "cas"))
    throw new RangeError("Invalid execution.");
  const progress = Array<number>(n).fill(0);
  const observed = Array<number | null>(n).fill(null);
  let owner: number | null = null;
  let receipts = 0;
  return schedule.map((client) => {
    if (
      !Number.isInteger(client) ||
      client < 0 ||
      client >= n ||
      progress[client] >= 2
    )
      throw new RangeError("Invalid client schedule.");
    const phase = progress[client]++ === 0 ? "read" : "commit";
    let accepted = false;
    if (phase === "read") observed[client] = owner;
    else if (
      observed[client] === null &&
      (policy === "split" || owner === null)
    ) {
      owner = client;
      receipts++;
      accepted = true;
    }
    return { client, phase, seen: observed[client], owner, accepted, receipts };
  });
}
/** Enumerate the linear extensions of n disjoint read-before-commit pairs. */
export function explore(n: ClientCount, policy: Policy): Exploration {
  validCount(n);
  const remaining = Array<number>(n).fill(2);
  const prefix: number[] = [];
  const result: Exploration = {
    total: 0,
    violations: 0,
    maxReceipts: 0,
    firstWitness: null,
  };
  function visit(): void {
    if (prefix.length === 2 * n) {
      const steps = replay(n, prefix, policy);
      const receipts = steps[steps.length - 1].receipts;
      result.total++;
      result.maxReceipts = Math.max(result.maxReceipts, receipts);
      if (receipts > 1) {
        result.violations++;
        result.firstWitness ??= [...prefix];
      }
      return;
    }
    for (let client = 0; client < n; client++) {
      if (!remaining[client]) continue;
      remaining[client]--;
      prefix.push(client);
      visit();
      prefix.pop();
      remaining[client]++;
    }
  }
  visit();
  return result;
}
export function stepDescription(step: Step): string {
  const who = "Client " + clientNames[step.client];
  if (step.phase === "read")
    return (
      who +
      " reads " +
      (step.seen === null
        ? "a free seat."
        : "a seat owned by " + clientNames[step.seen] + ".")
    );
  return (
    who +
    (step.accepted ? " confirms the reservation." : " receives a rejection.")
  );
}
