import http from "node:http";
import { Readable } from "node:stream";

/** Adapt a Fetch API handler to an ordinary Node HTTP server. */
export function httpServer(handler) {
  return http.createServer(async (req, res) => {
    try {
      const init = { method: req.method, headers: req.headers };
      if (req.method !== "GET" && req.method !== "HEAD") {
        init.body = Readable.toWeb(req);
        init.duplex = "half";
      }
      const request = new Request(
        new URL(req.url, "http://" + (req.headers.host || "localhost")),
        init,
      );
      const response = await handler(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(res);
      else res.end();
    } catch {
      if (!res.headersSent)
        res.writeHead(500, { "content-type": "text/plain" });
      res.end("Request could not be served.");
    }
  });
}
