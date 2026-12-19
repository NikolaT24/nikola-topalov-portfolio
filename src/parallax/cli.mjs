import { open } from "node:fs/promises";
import { constants } from "node:fs";
import { decode, evaluate, maxBytes, prepare } from "./api.mjs";

async function load(path) {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    if (!(await file.stat()).isFile()) throw new TypeError("Expected a file");
    const buffer = Buffer.alloc(maxBytes + 1);
    let used = 0;
    while (used < buffer.length) {
      const { bytesRead } = await file.read(buffer, used, buffer.length - used);
      if (bytesRead === 0) return decode(buffer.subarray(0, used));
      used += bytesRead;
    }
    throw new RangeError("Trace too long");
  } finally {
    await file.close();
  }
}

const [path, ...order] = process.argv.slice(2);
if (!path || path === "--help") {
  console.error("Usage: node cli.mjs TRACE.json [OPERATION_ID ...]");
  if (!path) process.exitCode = 2;
} else {
  let job;
  try {
    const trace = await load(path);
    job = prepare(order.length ? { trace, order } : { trace });
  } catch {
    console.error(
      "Cannot read a valid trace and optional order. See docs/API.md for limits.",
    );
    process.exitCode = 2;
  }
  if (job) console.log(JSON.stringify(evaluate(job), null, 2));
}
