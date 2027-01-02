import { randomBytes } from "node:crypto";
import { createServer, request } from "node:http";
import { once } from "node:events";

export async function listen(server, port = 0) {
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

// No configurable URL, proxy, redirects, retries or connection reuse.
export function post(port, path, authorization, timeout = 2000) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "127.0.0.1",
        port,
        path,
        method: "POST",
        agent: false,
        headers: authorization ? { authorization } : {},
        signal: AbortSignal.timeout(timeout),
      },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on("data", (chunk) => {
          size += chunk.length;
          if (size > 4096) {
            reject(new Error("Response too large"));
            res.destroy();
            return;
          }
          chunks.push(chunk);
        });
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function createIssuer() {
  // The issuer only sees bearer bytes. No generation or reader in the request.
  const allowed = new Set();
  function mint() {
    const value = "Bearer " + randomBytes(32).toString("base64url");
    allowed.add(value);
    return value;
  }
  const old = mint();
  let next;
  const server = createServer((req, res) => {
    req.resume();
    const login = req.method === "POST" && req.url === "/login";
    const accepted = allowed.has(req.headers.authorization);
    res.writeHead(login ? (accepted ? 204 : 401) : 404).end();
  });
  const port = await listen(server);
  return {
    port,
    current: () => next ?? old,
    rotate() {
      if (next) throw new Error("Already rotated");
      next = mint();
      return next;
    },
    retire() {
      if (!next || !allowed.delete(old)) throw new Error("Invalid retirement");
    },
    close() {
      allowed.clear();
      server.close();
      server.closeAllConnections();
    },
  };
}

export async function authenticate(port, bearer) {
  try {
    const { status } = await post(port, "/login", bearer);
    if (status === 204 || status === 401) return status;
  } catch {
    // Network failures are never authentication failures.
  }
  return "error";
}
