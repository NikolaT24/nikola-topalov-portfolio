import { analyze } from "./model.ts";

const args = process.argv.slice(2);
const [mode = "poll", tick = "4", replacement] = args;
if (
  !["poll", "read", "env", "subpath"].includes(mode) ||
  !/^(?:[0-9]|10)$/.test(tick) ||
  (args.length > 2 && replacement !== "--rollout") ||
  args.length > 3
) {
  console.error(
    "Usage: node cli.mjs [poll|read|env|subpath] [0..10] [--rollout]",
  );
  process.exitCode = 2;
} else {
  const cut = Number(tick);
  const rollout = replacement === "--rollout";
  console.log(
    JSON.stringify(
      { mode, cut, rollout, ...analyze(mode, cut, rollout) },
      null,
      2,
    ),
  );
}
