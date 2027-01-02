import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dashboard } from "./dashboard.mjs";
import { sendMetrics } from "./dogstatsd.mjs";
import { kindDriver, localDriver } from "./drivers.mjs";
import { policies, trial } from "./experiment.mjs";

async function main(args) {
  const kind = args[0] === "--kind";
  const name = kind ? args.splice(0, 2)[1] : null;
  const exportMetrics = args.at(-1) === "--dogstatsd";
  if (exportMetrics) args.pop();
  if (args.length > 1 || (args.length && !policies.includes(args[0]))) {
    console.error("Usage: npm run auth -- [early|deferred] [--dogstatsd]");
    process.exitCode = 2;
    return;
  }
  const mode = kind ? "kind" : "local";
  const selected = args.length ? args : kind ? ["early"] : policies;
  const reports = [];
  for (const policy of selected) {
    const report = await trial(
      kind ? kindDriver(name) : localDriver(),
      mode,
      policy,
    );
    reports.push(report);
    console.log(
      JSON.stringify({
        mode,
        policy,
        passed: report.passed,
        totals: report.totals,
        metrics: report.metrics,
      }),
    );
    if (!report.passed) process.exitCode = 1;
  }
  const root = new URL("./reports/", import.meta.url);
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(new URL(mode + "-", root));
  writeFileSync(
    join(dir, "results.json"),
    JSON.stringify(reports, null, 2) + "\n",
  );
  writeFileSync(join(dir, "index.html"), dashboard(reports));
  console.log("Dashboard", join(dir, "index.html"));
  if (exportMetrics) {
    const valid = reports.filter((report) => report.passed);
    if (valid.length !== reports.length)
      console.error("Skipped invalid trials for DogStatsD.");
    if (valid.length) await sendMetrics(valid);
  }
}

main(process.argv.slice(2)).catch(() => {
  console.error(
    "Experiment failed. Check worker availability, rollout and reader transitions.",
  );
  process.exitCode = 1;
});
