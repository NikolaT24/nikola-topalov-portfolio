import { fork } from "node:child_process";
import { watch } from "node:fs";
import { once } from "node:events";

// The generator reads CSS, translations and templates directly from disk.
// Watching the server's import graph alone misses edits to these files.
const root = new URL("../", import.meta.url);
const child = (file) =>
  fork(new URL(file, import.meta.url), process.argv.slice(2));
let server;
let building = false;
let dirty = false;
let timer;

async function rebuild() {
  dirty = true;
  if (building) return;
  building = true;
  try {
    while (dirty) {
      dirty = false;
      const [code] = await once(child("build.mjs"), "exit");
      // Leave the previous build serving if an edit has a syntax error.
      if (code !== 0 || dirty) continue;
      if (server?.kill()) await once(server, "exit");
      server = child("serve.mjs");
      server.once("exit", () => {
        server = undefined;
      });
    }
  } finally {
    building = false;
  }
}
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(rebuild, 120);
}
for (const dir of [
  "src",
  "server",
  "scripts",
  "public",
  "i18n",
  "e2e",
  "tests",
  "projects",
  ".github",
]) {
  watch(new URL(dir, root), { recursive: true }, (_, file) => {
    if (!file?.split(/[\\/]/).includes("target")) schedule();
  });
}
watch(root, (_, file) => {
  if (
    file &&
    /^(?:package(?:-lock)?\.json|tsconfig\.json|playwright\.config\.mjs|README\.md|LICENSE|NOTICE|\.gitignore)$/.test(
      file,
    )
  )
    schedule();
});
await rebuild();
