/** Keep the original English-card entry point and share typography with its translations. */
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const renderer = fileURLToPath(
  new URL("./localized-social-covers.py", import.meta.url),
);
const interpreters = process.env.PYTHON
  ? [process.env.PYTHON]
  : ["python3", "/usr/bin/python3"];
const python = interpreters.find(
  (candidate) =>
    spawnSync(candidate, ["-c", "import PIL, fontTools, brotli"]).status === 0,
);
if (!python) {
  throw new Error(
    "Set PYTHON to an interpreter with Pillow, FontTools, and Brotli.",
  );
}
execFileSync(python, [renderer, "en"], { stdio: "inherit" });
