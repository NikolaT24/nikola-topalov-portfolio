import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { unzipSync } from "fflate";
import { referenceCases } from "../src/reference-check.ts";
import worker from "../dist/server/index.js";

// Exercise the exact bytes a visitor downloads, outside the source checkout.
const directory = await mkdtemp(path.join(tmpdir(), "portfolio-downloads-"));
async function extract(name) {
  const response = await worker.fetch(
    new Request(`https://portfolio.test/downloads/${name}.zip`),
  );
  assert.equal(response.status, 200, name);
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const destination = path.join(directory, name);
  for (const [file, bytes] of Object.entries(files)) {
    const target = path.resolve(destination, file);
    assert.ok(target.startsWith(destination + path.sep), file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  return destination;
}

try {
  const parallaxDir = await extract("parallax");
  execFileSync(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "--test",
      "tests/*.test.mjs",
      "lab/*.test.mjs",
    ],
    { cwd: parallaxDir, stdio: "inherit" },
  );
  execFileSync(
    process.execPath,
    ["--disable-warning=ExperimentalWarning", "demo.mjs", "--build"],
    { cwd: parallaxDir, stdio: "inherit" },
  );
  execFileSync("bash", ["-n", "lab/run.sh"], { cwd: parallaxDir });
  const rotationDir = await extract("keyframe");
  execFileSync(
    process.execPath,
    ["--test", "cli.test.mjs", "model.test.mjs", "lab/probe.test.mjs"],
    { cwd: rotationDir, stdio: "inherit" },
  );
  execFileSync("bash", ["-n", "lab/run.sh"], { cwd: rotationDir });
  for (const name of [
    "engineering-labs",
    "lost-reply",
    "paper-trail",
    "procurement-workbench",
  ]) {
    const cwd = await extract(name);
    const tests = (await readdir(path.join(cwd, "tests"))).filter((file) =>
      file.endsWith(".test.mjs"),
    );
    assert.ok(tests.length, name);
    console.log(`Testing ${name}.zip`);
    if (name === "paper-trail") {
      execFileSync("npm", ["run", "demo"], { cwd, stdio: "inherit" });
      const source = "public/downloads/reference_check.py";
      const result = execFileSync("python3", [source, "--json"], {
        cwd,
        encoding: "utf8",
      });
      assert.deepEqual(
        JSON.parse(result),
        referenceCases,
        "TypeScript and XML must agree on every invoice",
      );
      const download = await worker.fetch(
        new Request("https://portfolio.test/downloads/reference_check.py"),
      );
      assert.equal(
        await download.text(),
        await readFile(path.join(cwd, source), "utf8"),
      );
    }
    execFileSync(
      process.execPath,
      ["--test", ...tests.map((file) => path.join("tests", file))],
      { cwd, stdio: "inherit" },
    );
  }
  // Rebuild using the published lockfile. A missing source file may pass in the checkout.
  const cwd = await extract("nikola-topalov-portfolio-source");
  for (const args of [
    ["ci", "--no-audit", "--no-fund"],
    ["run", "check"],
    ["run", "build"],
    ["run", "verify"],
  ]) {
    execFileSync("npm", args, { cwd, stdio: "inherit" });
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}
