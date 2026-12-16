import { explore, type ClientCount } from "./concurrency.ts";
import { verifyKernel } from "./precision.ts";
export const checkSchedules = (clients: ClientCount) => ({
  split: explore(clients, "split"),
  cas: explore(clients, "cas"),
});
export type CheckJob =
  | { kind: "schedules"; clients: ClientCount }
  | { kind: "precision"; seed: number };
export function evaluateJob(job: CheckJob) {
  return job.kind === "schedules"
    ? { kind: job.kind, result: checkSchedules(job.clients) }
    : { kind: job.kind, result: verifyKernel(job.seed) };
}
export type CheckReply = ReturnType<typeof evaluateJob>;
