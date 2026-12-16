import { parseArgs } from "node:util";
import { buildIndex, searchIndex } from "./index.mjs";
import { investigate, makeEvidenceBrief, retrieveFromIndex } from "./llm.mjs";

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      db: { type: "string", default: "paper-trail.sqlite" },
      stage: { type: "string", default: "after" },
      omit: { type: "string" },
    },
    allowPositionals: true,
  });
  const [command, query] = positionals;
  if (command === "index" && positionals.length === 1)
    return buildIndex(values.db);
  if (
    !["search", "trace", "ask", "investigate"].includes(command) ||
    positionals.length !== 2 ||
    !query.trim()
  )
    throw new Error(
      'Usage: node scripts/paper-trail/cli.mjs index | search|trace|ask|investigate "question" [--stage before|after] [--omit SOURCE] [--db PATH]',
    );
  const request = {
    query,
    mode: "hybrid",
    stage: values.stage,
    omit: values.omit,
  };
  if (command === "search") return searchIndex(values.db, request);
  if (command === "trace") return retrieveFromIndex(values.db, request);
  const config = {
    endpoint: process.env.PAPER_TRAIL_LLM_URL,
    model: process.env.PAPER_TRAIL_MODEL,
    apiKey: process.env.PAPER_TRAIL_API_KEY,
  };
  if (command === "investigate") return investigate(values.db, request, config);
  return makeEvidenceBrief(retrieveFromIndex(values.db, request), config);
}

try {
  console.log(JSON.stringify(await main(), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
