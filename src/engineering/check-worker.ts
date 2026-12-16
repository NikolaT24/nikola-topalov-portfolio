import { evaluateJob, type CheckJob } from "./jobs.ts";
self.addEventListener("message", (event: MessageEvent<CheckJob>) => {
  self.postMessage(evaluateJob(event.data));
});
