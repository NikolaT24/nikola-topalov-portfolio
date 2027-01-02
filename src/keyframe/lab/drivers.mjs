import { execFile, fork } from "node:child_process";
import { once } from "node:events";
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { command } from "./worker.mjs";

// Exercise the actual container entrypoint without requiring a cluster.
export function localDriver() {
  const dir = mkdtempSync(join(tmpdir(), "keyframe-auth-"));
  const file = join(dir, "live", "marker");
  const pinned = join(dir, "pinned");
  let child, port;
  async function stop() {
    if (child?.pid && child.exitCode === null && !child.signalCode) {
      const closed = once(child, "close");
      child.kill();
      const force = setTimeout(() => child.kill("SIGKILL"), 3000);
      try {
        await closed;
      } finally {
        clearTimeout(force);
      }
    }
  }
  async function start(marker) {
    rmSync(pinned, { force: true });
    linkSync(file, pinned);
    child = fork(new URL("./worker.mjs", import.meta.url), [], {
      cwd: dir,
      env: { INJECTED_MARKER: marker },
      execArgv: [],
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    });
    port = await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Startup timeout")),
        10_000,
      );
      child.once("message", (value) => {
        clearTimeout(timeout);
        resolve(value);
      });
      child.once("error", reject);
      child.once("close", () => {
        clearTimeout(timeout);
        reject(new Error("Worker stopped"));
      });
    });
  }
  return {
    async start() {
      mkdirSync(join(dir, "live"));
      writeFileSync(file, "demo-copper");
      await start("demo-copper");
    },
    command: (action) => command(action, port),
    project() {
      writeFileSync(file + ".next", "demo-iris");
      renameSync(file + ".next", file);
    },
    reload: () => child.kill("SIGHUP"),
    async replace() {
      await stop();
      await start("demo-iris");
    },
    async close() {
      try {
        await stop();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}

export function kindDriver(name) {
  if (!/^keyframe-[a-f0-9]{16}$/.test(name) || !process.env.KUBECONFIG) {
    throw new Error("Missing isolated cluster");
  }
  async function kubectl(timeout, ...args) {
    const { stdout } = await promisify(execFile)(
      "kubectl",
      [
        "--kubeconfig",
        process.env.KUBECONFIG,
        "--context",
        "kind-" + name,
        "--namespace",
        "default",
        ...args,
      ],
      { timeout, killSignal: "SIGKILL" },
    );
    return stdout;
  }

  const k = (...args) => kubectl(130_000, ...args);
  let pod;
  async function selectPod() {
    await k("rollout", "status", "deployment/keyframe", "--timeout=120s");
    const { items } = JSON.parse(
      await k("get", "pods", "-l", "app=keyframe", "-o", "json"),
    );
    const active = items.filter((p) => !p.metadata.deletionTimestamp);
    if (active.length !== 1 || active[0].metadata.name === pod) {
      throw new Error("Expected one fresh Pod");
    }
    pod = active[0].metadata.name;
  }
  async function check() {
    const count = await k(
      "get",
      "pod",
      pod,
      "-o",
      "jsonpath={.status.containerStatuses[0].restartCount}",
    );
    if (count.trim() !== "0") throw new Error("Container restarted");
  }
  return {
    start: selectPod,
    async command(action, timeout = 30_000) {
      const value = await kubectl(
        Math.min(timeout, 30_000),
        "exec",
        pod,
        "--",
        "node",
        "worker.mjs",
        action,
      );
      if (action === "sample") await check();
      return JSON.parse(value);
    },
    project: () =>
      k(
        "patch",
        "secret",
        "rotation",
        "--type=merge",
        "-p",
        JSON.stringify({ stringData: { marker: "demo-iris" } }),
      ),
    reload: () =>
      k("exec", pod, "--", "node", "-e", 'process.kill(1, "SIGHUP")'),
    async replace() {
      await check();
      await k("rollout", "restart", "deployment/keyframe");
      await selectPod();
    },
    async close() {}, // run.sh owns the private kubeconfig, image and cluster.
  };
}
