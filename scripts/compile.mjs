import { build, transform } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const options = {
  absWorkingDir: root,
  bundle: true,
  format: "esm",
  target: "es2022",
  write: false,
  minify: true,
  charset: "utf8",
};

// Bundle the controls needed at first paint. Keep the same URL for shared
// state and for each optional tool, including the offline workbench modules.
export async function browserModules(files) {
  const critical = new Set([
    "./app.ts",
    "./editorial.ts",
    "./print-captions.ts",
    "./language-menu.ts",
    "./wayfinding.ts",
    "./reading.ts",
    "./about-reveal.ts",
    "./dom.ts",
    "./language.ts",
  ]);
  const result = await build({
    ...options,
    entryPoints: files.map((name) => "src/" + name),
    outbase: "src",
    outdir: "js",
    plugins: [
      {
        name: "browser-modules",
        setup(build) {
          build.onResolve({ filter: /^\.{1,2}\/.*\.ts$/ }, (args) => {
            if (args.kind === "entry-point") return;
            if (
              args.kind === "import-statement" &&
              args.resolveDir === path.join(root, "src") &&
              critical.has(args.path)
            )
              return;
            return { path: args.path.replace(/\.ts$/, ".js"), external: true };
          });
        },
      },
    ],
  });
  return result.outputFiles.map((file) => [
    "/" + path.relative(root, file.path).split(path.sep).join("/"),
    file.contents,
  ]);
}

export async function stylesheet(css) {
  const { code } = await transform(css, {
    loader: "css",
    minifyWhitespace: true,
    charset: "utf8",
  });
  return code;
}

// Keep the large generated data tables out of the parser. Only the request
// handler and its real ESM dependencies need to pass through the bundler.
export async function workerScript(assets, examples, clientVersion) {
  const result = await build({
    ...options,
    platform: "neutral",
    stdin: {
      resolveDir: root,
      contents: `
        import { createWorker } from "./server/worker.mjs";
        export default createWorker(assets, examples, ${JSON.stringify(clientVersion)});
      `,
    },
  });
  return [
    "const examples = " + JSON.stringify(examples) + ";",
    "const assets = " + JSON.stringify(assets) + ";",
    result.outputFiles[0].text,
  ].join("\n");
}
