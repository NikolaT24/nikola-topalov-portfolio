import { investigateInvoice } from "../src/evidence/model.ts";
import { evaluateInvoices } from "./evaluate.mjs";
import { fresh } from "./fresh.mjs";
import { freshGold } from "./fresh-gold.mjs";

export function compareInvoices() {
  const datasets = {};
  for (const [name, args] of [
    ["regression", []],
    ["fresh", [fresh, freshGold, "Synthetic invoice holdout v2"]],
  ]) {
    datasets[name] = {};
    for (const policy of ["score", "scoped"]) {
      const run = (request) => investigateInvoice(request, policy);
      datasets[name][policy] = evaluateInvoices(run, ...args).modes;
    }
  }
  return datasets;
}

export function summaries(datasets) {
  const rows = [];
  for (const [dataset, policies] of Object.entries(datasets))
    for (const [policy, modes] of Object.entries(policies))
      for (const [mode, { summary }] of Object.entries(modes))
        rows.push({ dataset, policy, mode, ...summary });
  return rows;
}

if (import.meta.main) {
  const results = compareInvoices();
  if (process.argv.includes("--json"))
    console.log(JSON.stringify(results, null, 2));
  else if (process.argv.includes("--summary"))
    console.log(JSON.stringify(summaries(results), null, 2));
  else console.table(summaries(results));
}
