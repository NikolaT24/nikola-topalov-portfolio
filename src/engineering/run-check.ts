import { evaluateJob, type CheckJob, type CheckReply } from "./jobs.ts";
export function runCheck(job: CheckJob): Promise<CheckReply> {
  return new Promise((resolve, reject) => {
    let worker: Worker | undefined;
    let finished = false;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const fallback = () => {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      worker?.terminate();
      setTimeout(() => {
        try {
          resolve(evaluateJob(job));
        } catch (error) {
          reject(error);
        }
      }, 0);
    };
    if (typeof Worker === "undefined") {
      fallback();
      return;
    }
    try {
      worker = new Worker(new URL("./check-worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (event: MessageEvent<CheckReply>) => {
        if (finished) return;
        finished = true;
        clearTimeout(watchdog);
        worker?.terminate();
        resolve(event.data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        fallback();
      };
      worker.onmessageerror = fallback;
      // A stalled module request may never dispatch an error.
      watchdog = setTimeout(fallback, 5_000);
      worker.postMessage(job);
    } catch {
      fallback();
    }
  });
}
