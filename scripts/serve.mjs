import { httpServer } from "./http-server.mjs";
import { existsSync } from "node:fs";
if (!existsSync(new URL("../dist/server/index.js", import.meta.url)))
  await import("./build.mjs");
const { default: worker } = await import("../dist/server/index.js");
const argv = process.argv.slice(2);
const valueAfter = (key) =>
  argv.includes(key) ? argv[argv.indexOf(key) + 1] : null;
const port = Number(
  process.env.PORT || valueAfter("--port") || valueAfter("-p") || 4173,
);
const hostname = process.env.HOST || valueAfter("--host") || "0.0.0.0";
httpServer((request) => worker.fetch(request)).listen(port, hostname, () =>
  console.log("Portfolio listening on " + hostname + ":" + port),
);
