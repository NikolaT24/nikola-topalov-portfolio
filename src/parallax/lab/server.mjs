import { createServer } from "node:http";

// Internal clients address a fixed peer. No request parameter chooses an upstream.
export async function exchange(origin, path, method = "GET", signal) {
  const timeout = AbortSignal.timeout(8_000);
  const response = await fetch(origin + path, {
    method,
    ...(method === "PUT" && {
      headers: { "content-type": "application/json" },
      body: "1",
    }),
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(`${method} ${path}: HTTP ${response.status}`);
  return result;
}

function reply(res, status, data, headers = {}) {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
    ...headers,
  });
  res.end(JSON.stringify(data));
}

// Each policy has a fresh register. Each register accepts exactly one write.
// A failed write invalidates the trial, even if a replica saw its value.
function createRegister() {
  const gate = Promise.withResolvers();
  return { value: 0, phase: "initial", gate };
}

async function writeOnce(slot, peer, path, gateMs, res) {
  slot.value = 1;
  slot.phase = "pending";
  const timer = setTimeout(() => slot.gate.resolve(false), gateMs);
  try {
    const released = await slot.gate.promise;
    if (!released) {
      slot.phase = "failed";
      return reply(res, 504, { error: "barrier timed out" });
    }
    const ack = await exchange(peer(), path, "PUT");
    if (ack.value !== 1) throw new Error("replication not acknowledged");
    slot.phase = "complete";
    reply(res, 200, { value: 1 });
  } catch {
    slot.phase = "failed";
    reply(res, 502, { error: "replication failed" });
  } finally {
    clearTimeout(timer);
  }
}

// A fixed-width fixture keeps the transport separate from arbitrary register
// values accepted by the general checker. Reject all other wire encodings.
async function readOne(req) {
  if (
    req.headers["content-length"] !== "1" ||
    req.headersDistinct["content-type"]?.length !== 1 ||
    !/^identity$/i.test(req.headers["content-encoding"] ?? "identity") ||
    req.headers["content-type"] !== "application/json"
  )
    return false;
  let byte;
  for await (const chunk of req) byte = chunk[0];
  return byte === 49;
}

export function replica(role, peer, gateMs = 5_000) {
  if (!["east", "west"].includes(role)) throw new Error("Unknown role");
  const slots = { local: createRegister(), primary: createRegister() };
  const writer = role === "east";

  async function handle(req, res) {
    const { method, url } = req;
    const allow = (methods) =>
      reply(res, 405, { error: "method not allowed" }, { Allow: methods });
    if (url === "/ready") {
      if (method !== "GET") return allow("GET");
      return reply(res, 200, { role });
    }
    const match =
      /^\/(v1\/registers|lab\/gate|lab\/replicate)\/(local|primary)$/.exec(url);
    if (!match) return reply(res, 404, { error: "unknown route" });
    const [, route, policy] = match;
    const slot = slots[policy];
    const conflict = () => reply(res, 409, { error: "wrong phase" });
    if (route === "lab/gate" && writer) {
      if (method === "GET") return reply(res, 200, { phase: slot.phase });
      if (method !== "POST") return allow("GET, POST");
      // A malformed control request must never release the waiting writer.
      if (
        req.headers["transfer-encoding"] ||
        Number(req.headers["content-length"] ?? 0)
      ) {
        req.resume();
        return reply(res, 400, { error: "expected an empty release request" });
      }
      if (slot.phase !== "pending") return conflict();
      slot.phase = "replicating";
      slot.gate.resolve(true);
      return reply(res, 202, { released: true });
    }
    if (route === "lab/replicate" && !writer) {
      if (method !== "PUT") return allow("PUT");
      if (!(await readOne(req)))
        return reply(res, 400, { error: "expected 1" });
      if (slot.phase !== "initial") return conflict();
      slot.value = 1;
      slot.phase = "complete";
      return reply(res, 200, { value: 1 });
    }
    if (route !== "v1/registers")
      return reply(res, 404, { error: "unknown route" });
    if (method === "GET") {
      if (slot.phase === "failed")
        return reply(res, 503, { error: "trial failed" });
      if (!writer && policy === "primary") {
        const { value } = await exchange(peer(), url);
        if (value !== 0 && value !== 1) throw new Error("bad replica response");
        return reply(res, 200, { value });
      }
      return reply(res, 200, { value: slot.value });
    }
    if (!writer || method !== "PUT") return allow(writer ? "GET, PUT" : "GET");
    if (!(await readOne(req))) return reply(res, 400, { error: "expected 1" });
    // The test-and-set runs in one turn of the event loop, after body parsing.
    if (slot.phase !== "initial") return conflict();
    return writeOnce(slot, peer, "/lab/replicate/" + policy, gateMs, res);
  }

  return createServer(
    {
      requestTimeout: 10_000,
      headersTimeout: 5_000,
      connectionsCheckingInterval: 1000,
    },
    (req, res) => {
      handle(req, res).catch(() => {
        if (!res.headersSent) reply(res, 502, { error: "peer unavailable" });
        else res.destroy();
      });
    },
  );
}

if (import.meta.main) {
  const role = process.argv[2];
  const peer = role === "east" ? "west" : "east";
  const server = replica(role, () => `http://${peer}:8080`);
  server.listen(8080, "0.0.0.0");
  process.on("SIGTERM", () => server.close());
}
