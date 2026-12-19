import { analyze, verify } from "./src/checker.ts";

// Only built-in synthetic examples may cross the copy/paste boundary.
const cases = new Set(["incident", "overlap", "unwritten"]);
function fixture(name) {
  return {
    initial: 0,
    ops: [
      { id: "W", kind: "write", value: 1, start: 0, end: 5 },
      { id: "A", kind: "read", value: 1, start: 1, end: 2 },
      {
        id: "B",
        kind: "read",
        value: name === "unwritten" ? 2 : 0,
        start: name === "overlap" ? 1 : 3,
        end: 4,
      },
    ],
  };
}

function prompt(trace) {
  return [
    "Can a single atomic register explain this complete synthetic history?",
    "Use every ID once. If X.end <= Y.start, X must precede Y.",
    "Each write sets the value. Each read must return the latest value or the initial value before any writes.",
    "Return only JSON with a single order key. Its value must be an array of the original IDs in a legal order, or null if no legal order exists.",
    JSON.stringify(trace),
  ].join("\n");
}

async function proposal() {
  let size = 0;
  const parts = [];
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 512) throw new RangeError();
    parts.push(chunk);
  }
  const text = new TextDecoder("utf-8", { fatal: true }).decode(
    Buffer.concat(parts),
  );
  const { order } = JSON.parse(text);
  if (
    order !== null &&
    (!Array.isArray(order) ||
      order.length > 12 ||
      order.some(
        (id) =>
          typeof id !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,15}$/.test(id),
      ))
  )
    throw new TypeError();
  // IDs never contain spaces or escapes. Exact shape rejects duplicate keys
  // as well as extraneous fields that a permissive parser might ignore.
  if (text.replace(/[ \t\r\n]/g, "") !== JSON.stringify({ order }))
    throw new TypeError();
  return order;
}

async function main([command, name, ...extra]) {
  if (
    extra.length ||
    !cases.has(name) ||
    !["prompt", "check"].includes(command)
  ) {
    console.error(
      "Usage: node review.mjs prompt|check incident|overlap|unwritten",
    );
    return 2;
  }
  const trace = fixture(name);
  if (command === "prompt") {
    console.log(prompt(trace));
    return 0;
  }
  let order;
  try {
    order = await proposal();
  } catch {
    console.error(
      "Expected up to 512 bytes of JSON with a single order key holding an ID array or null.",
    );
    return 2;
  }
  const analysis = analyze(trace);
  const review =
    order === null
      ? {
          valid: !analysis.legal,
          reason: analysis.legal
            ? "impossibility-refuted"
            : "impossibility-confirmed",
        }
      : verify(trace, order);
  console.log(JSON.stringify({ name, review, analysis }, null, 2));
  return review.valid ? 0 : 1;
}

process.exitCode = await main(process.argv.slice(2));
