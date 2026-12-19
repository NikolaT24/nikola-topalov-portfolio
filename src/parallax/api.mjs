import { once } from "node:events";
import { createServer } from "node:http";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import {
  analyze,
  validate,
  verify,
  parseTraceJSON,
  TraceFormatError,
} from "./src/checker.ts";

export const maxBytes = 16 * 1024;
const maxJobMs = 10_000;

export function decode(bytes) {
  return parseTraceJSON(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
}

// Validate the envelope before committing a worker slot. A syntactically valid
// proposal may still be a bad permutation, which is a result worth reporting.
export function prepare(input) {
  if (
    !input ||
    typeof input !== "object" ||
    !Object.hasOwn(input, "trace") ||
    Object.keys(input).some((key) => key !== "trace" && key !== "order")
  )
    throw new TypeError("Invalid request");
  const trace = validate(input.trace);
  if (!Object.hasOwn(input, "order")) return { trace };
  const { order } = input;
  if (
    !Array.isArray(order) ||
    order.length > 12 ||
    order.some(
      (id) =>
        typeof id !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,15}$/.test(id),
    )
  )
    throw new TypeError("Invalid order");
  return { trace, order };
}

export function evaluate({ trace, order }) {
  const result = { analysis: analyze(trace) };
  if (order !== undefined) result.proposal = verify(trace, order);
  return result;
}

// One disposable worker per accepted check isolates each search. Slots are
// held through termination, including when a client disconnects mid-search.
async function offload(job) {
  const worker = new Worker(new URL(import.meta.url), { workerData: job });
  try {
    const [report] = await once(worker, "message", {
      signal: AbortSignal.timeout(maxJobMs),
    });
    return report;
  } finally {
    await worker.terminate();
  }
}

function reply(res, status, value, headers = {}) {
  if (res.destroyed || res.writableEnded) return;
  const json = JSON.stringify(value);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(json),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(json);
}

export function createApi({ capacity = 2, run = offload } = {}) {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 8)
    throw new RangeError("Capacity must be an integer from 1 to 8.");
  let active = 0;
  let draining = false;

  async function check(res, bytes) {
    let payload, job;
    try {
      payload = decode(bytes);
    } catch (error) {
      if (error instanceof TraceFormatError)
        return reply(res, 422, { error: "invalid_input" });
      return reply(res, 400, { error: "invalid_json" });
    }
    try {
      job = prepare(payload);
    } catch {
      return reply(res, 422, { error: "invalid_input" });
    }
    if (draining || active >= capacity)
      return reply(
        res,
        503,
        { error: draining ? "draining" : "busy" },
        { "Retry-After": "1" },
      );
    // This admission decision and increment form one synchronous turn.
    active++;
    try {
      reply(res, 200, await run(job));
    } catch (error) {
      if (error?.name === "AbortError")
        reply(res, 504, { error: "check_timeout" });
      else reply(res, 500, { error: "check_failed" });
    } finally {
      active--;
    }
  }

  const server = createServer(
    {
      headersTimeout: 5_000,
      requestTimeout: 10_000,
      keepAliveTimeout: 3_000,
      connectionsCheckingInterval: 1000,
      maxHeaderSize: 8 * 1024,
    },
    (req, res) => {
      req.on("error", () => res.destroy());
      function reject(status, error, headers = {}) {
        // Do not keep a connection with an unread request body in the pool.
        reply(res, status, { error }, { Connection: "close", ...headers });
        req.resume();
      }
      if (req.url === "/healthz") {
        if (req.method !== "GET")
          return reject(405, "method", { Allow: "GET" });
        if (
          req.headers["transfer-encoding"] ||
          Number(req.headers["content-length"] || 0)
        )
          return reject(400, "unexpected_body");
        return reply(res, draining ? 503 : 200, {
          status: draining ? "draining" : "ok",
        });
      }
      if (req.url !== "/v1/check") return reject(404, "not_found");
      if (req.method !== "POST")
        return reject(405, "method", { Allow: "POST" });
      if (
        req.headersDistinct["content-type"]?.length !== 1 ||
        !/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(
          req.headers["content-type"] ?? "",
        ) ||
        !/^identity$/i.test(req.headers["content-encoding"] ?? "identity")
      )
        return reject(415, "unsupported_media");
      if (Number(req.headers["content-length"]) > maxBytes)
        return reject(413, "body_too_large");

      let size = 0;
      const chunks = [];
      req.on("data", (chunk) => {
        if (res.writableEnded) return;
        size += chunk.length;
        if (size > maxBytes) return reject(413, "body_too_large");
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (!res.destroyed && !res.writableEnded)
          void check(res, Buffer.concat(chunks, size));
      });
    },
  );
  server.maxConnections = 32;
  server.drain = () => {
    draining = true;
    return new Promise((resolve) => {
      const deadline = setTimeout(
        () => server.closeAllConnections(),
        maxJobMs + 1000,
      );
      deadline.unref();
      server.close(() => {
        clearTimeout(deadline);
        resolve();
      });
    });
  };
  return server;
}

if (import.meta.main) {
  if (!isMainThread) {
    parentPort.postMessage(evaluate(workerData));
  } else {
    const port = process.env.PORT ?? "8787";
    if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
      console.error("PORT must be an integer from 1 to 65535.");
      process.exitCode = 2;
    } else {
      const server = createApi();
      server.on("error", (e) => {
        console.error("Cannot listen on the local port.", e.code);
        process.exitCode = 1;
      });
      server.listen(Number(port), "127.0.0.1", () => {
        console.log("Parallax API at http://127.0.0.1:" + port);
        const stop = () => void server.drain();
        process.once("SIGTERM", stop);
        process.once("SIGINT", stop);
      });
    }
  }
}
