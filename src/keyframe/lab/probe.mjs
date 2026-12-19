import { readFileSync } from "node:fs";

// Public, deliberately artificial fixtures. Never turn arbitrary input into a
// prefix, hash, length or exception message in a log.
const generations = new Map([
  ["demo-copper", "old"],
  ["demo-iris", "new"],
]);

function classify(raw) {
  return generations.get(raw) ?? "unknown";
}

function readGeneration(file) {
  try {
    return classify(readFileSync(file, "utf8"));
  } catch {
    return "unavailable";
  }
}

export function createProbe(directory, injected) {
  const environment = classify(injected);
  const reopen = () => readGeneration(`${directory}/live/marker`);
  let loaded = reopen();

  return {
    sample() {
      return {
        volume: reopen(),
        loaded,
        environment,
        subPath: readGeneration(`${directory}/pinned`),
      };
    },
    reload() {
      // A broken projection must not replace the last usable generation.
      const candidate = reopen();
      if (candidate !== "old" && candidate !== "new") return false;
      loaded = candidate;
      return true;
    },
  };
}

if (import.meta.main) {
  const probe = createProbe(".", process.env.INJECTED_MARKER);
  let previous;
  function observe() {
    const current = JSON.stringify(probe.sample());
    if (previous !== current) console.log(current);
    previous = current;
  }
  process.on("SIGHUP", () => {
    probe.reload();
    observe();
  });
  const timer = setInterval(observe, 250);
  process.on("SIGTERM", () => clearInterval(timer));
  observe();
}
