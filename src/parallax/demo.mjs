import { mkdir, readFile, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { article } from "./page.mjs";
function documentFor(de) {
  const base = de ? "../" : "./";
  return `<!doctype html><html lang="${de ? "de" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Parallax · Nikola Topalov</title><link href="${base}styles.css" rel="stylesheet"><style>body{width:min(92%,1200px);margin:2rem auto;font:1rem/1.5 system-ui,sans-serif;color:#13162b;background:#faf9fc}nav{display:flex;justify-content:space-between}nav a{color:inherit}</style></head>
<body><nav><strong>Nikola Topalov</strong><a id="px-language" href="${de ? "../" : "de/"}" lang="${de ? "en" : "de"}">${de ? "English" : "Deutsch"}</a></nav>
<main class="px-main">${article(de).replace('src="parallax.svg"', 'src="' + base + 'parallax.svg"')}</main><script type="module" src="${base}explore.js"></script></body></html>`;
}
export async function assets() {
  const files = new Map([
    ["index.html", documentFor(false)],
    ["de/index.html", documentFor(true)],
  ]);
  for (const name of ["styles.css", "parallax.svg"])
    files.set(name, await readFile(new URL(name, import.meta.url), "utf8"));
  for (const name of ["scene", "checker", "explore"]) {
    const code = await readFile(
      new URL("src/" + name + ".ts", import.meta.url),
      "utf8",
    );
    files.set(
      name + ".js",
      stripTypeScriptTypes(code).replace(/(from "\.\/\w+)\.ts"/g, '$1.js"'),
    );
  }
  return files;
}
import { createServer } from "node:http";
import { extname } from "node:path";

const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".js": "text/javascript",
};

// Serve only generated assets from memory, never arbitrary filesystem paths.
export function preview(files) {
  return (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const [path] = req.url.split("?");
    if (path === "/de") {
      res.writeHead(308, { Location: req.url.replace(/^\/de/, "/de/") }).end();
      return;
    }
    const name = (path.endsWith("/") ? path + "index.html" : path).slice(1);
    if (!files.has(name)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": types[extname(name)] + "; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    });
    res.end(req.method === "HEAD" ? undefined : files.get(name));
  };
}

if (import.meta.main && process.argv[2] === "--build") {
  const destination = new URL("dist/", import.meta.url);
  await mkdir(new URL("de/", destination), { recursive: true });
  for (const [name, data] of await assets())
    await writeFile(new URL(name, destination), data);
  console.log("Built dist/index.html and dist/de/index.html");
} else if (import.meta.main) {
  createServer(preview(await assets())).listen(4173, "127.0.0.1", () => {
    console.log("Parallax running at http://127.0.0.1:4173/ — Ctrl+C to stop");
  });
}
