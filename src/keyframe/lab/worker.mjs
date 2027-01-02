import { createServer } from "node:http";
import { createProbe } from "./probe.mjs";
import { authenticate, createIssuer, listen, post } from "./issuer.mjs";

const controlPort = 8787;

// Keep the four existing readers and their strict fixture allowlist. Only the
// in-memory handles below can be sent to the loopback issuer.
async function startWorker(port) {
  const probe = createProbe(".", process.env.INJECTED_MARKER);
  const issuer = await createIssuer();
  const handles = new Map([["old", issuer.current()]]);
  let phase = "initial";

  function rotate() {
    handles.set("new", issuer.rotate());
    phase = "overlap";
  }
  // A new Pod has its own issuer. Restore the policy before its first login.
  if (probe.sample().environment === "new") rotate();

  process.on("SIGHUP", probe.reload);
  let sampling = false;
  const control = createServer(async (req, res) => {
    req.resume();
    if (req.method !== "POST") return res.writeHead(405).end();
    if (sampling) return res.writeHead(409).end();
    switch (req.url) {
      case "/rotate":
        if (phase !== "initial") return res.writeHead(409).end();
        rotate();
        break;
      case "/retire":
        if (phase !== "overlap") return res.writeHead(409).end();
        issuer.retire();
        phase = "retired";
        break;
      case "/state":
      case "/sample":
        break;
      default:
        return res.writeHead(404).end();
    }
    const state = probe.sample();
    const result = { phase, state };
    if (req.url === "/sample") {
      sampling = true;
      const pairs = await Promise.all(
        Object.entries(state).map(async ([reader, generation]) => [
          reader,
          await authenticate(issuer.port, handles.get(generation)),
        ]),
      );
      result.status = Object.fromEntries(pairs);
      sampling = false;
    }
    res
      .writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify(result));
  });
  function close() {
    process.off("disconnect", close);
    if (process.connected) process.disconnect();
    control.close();
    control.closeAllConnections();
    issuer.close();
  }
  process.once("SIGTERM", close);
  if (process.send) process.once("disconnect", close);
  return listen(control, port);
}

export async function command(action, port = controlPort) {
  const { status, body } = await post(port, "/" + action, undefined, 5000);
  if (status !== 200) throw new Error("Worker command failed");
  return JSON.parse(body);
}

if (import.meta.main) {
  try {
    const action = process.argv[2];
    if (action) console.log(JSON.stringify(await command(action)));
    else if (process.send) process.send(await startWorker(0));
    else await startWorker(controlPort);
  } catch {
    console.error("Worker unavailable");
    process.exit(1);
  }
}
