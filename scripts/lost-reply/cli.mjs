import { runSqliteCase, runSqliteMatrix } from "./sqlite.mjs";

const args = process.argv.slice(2);
const usage =
  "Usage: node scripts/lost-reply/cli.mjs [before|after same|changed]";

if (args.length === 1 && ["--help", "-h"].includes(args[0])) {
  console.log(usage);
} else if (args.length === 0) {
  console.log(JSON.stringify(runSqliteMatrix(), null, 2));
} else if (
  args.length === 2 &&
  ["before", "after"].includes(args[0]) &&
  ["same", "changed"].includes(args[1])
) {
  console.log(
    JSON.stringify(
      runSqliteCase({ fault: args[0], payload: args[1] }),
      null,
      2,
    ),
  );
} else {
  console.error(usage);
  process.exitCode = 2;
}
