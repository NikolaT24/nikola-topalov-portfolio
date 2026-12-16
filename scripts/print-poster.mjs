/** Regenerate the checked-in responsive stills. Requires Python 3 and Pillow with WebP support. */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { rasterizeStrip, initialAngle } from "../src/strip.ts";

const directory = fileURLToPath(new URL("../public/media/", import.meta.url));
const pixels = rasterizeStrip(initialAngle, 2160, 1140);
const encoder = `from PIL import Image
from pathlib import Path
import sys
master = Image.frombytes("RGBA", (2160, 1140), sys.stdin.buffer.read())
for width, height, quality, name in [(720, 380, 88, "mobius-small"), (1440, 760, 85, "mobius-print")]:
    image = master.resize((width, height), Image.Resampling.LANCZOS)
    image.save(Path(sys.argv[1]) / (name + ".webp"), "WEBP", quality=quality, alpha_quality=100, method=6)
`;
const result = spawnSync(
  process.env.PYTHON || "python3",
  ["-c", encoder, directory],
  { input: pixels, stdio: ["pipe", "inherit", "inherit"] },
);
if (result.error) throw result.error;
if (result.status !== 0) throw new Error("WebP encoding failed.");
