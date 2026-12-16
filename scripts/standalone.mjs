// The downloaded kit puts this entry point beside its compiled browser modules.
import { readFile } from "node:fs/promises";
import { httpServer } from "./http-server.mjs";
import { api } from "./server/workbench.ts";

const port = Number(process.env.PORT || 4174);
const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/site.css", ["site.css", "text/css"]],
]);
for (const module of [
  "boot",
  "api-client",
  "dom",
  "localize",
  "language",
  "invoice-review",
  "review-client",
  "whole-input",
]) {
  const file = module + ".js";
  files.set("/" + file, [file, "text/javascript"]);
}

async function workbench(request) {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/api/")) return api(request);
  const asset = files.get(pathname);
  if (!asset) return new Response(null, { status: 404 });
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response(null, {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  const [filename, mime] = asset;
  const bytes = await readFile(new URL(filename, import.meta.url));
  return new Response(request.method === "HEAD" ? null : bytes, {
    headers: {
      "content-type": mime + "; charset=utf-8",
      "content-length": String(bytes.length),
      "x-content-type-options": "nosniff",
    },
  });
}

httpServer(workbench).listen(port, "127.0.0.1", () => {
  console.log("Open Procurement Workbench at http://127.0.0.1:" + port);
});
