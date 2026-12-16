import { listTrace, treeTrace, type TreeOperation } from "./model.ts";
import { balanced, ordered, listSeed } from "./views.ts";

export type ListRun = { kind: "list"; values: readonly number[] };
export type TreeRun = {
  kind: "tree";
  shape: "balanced" | "chain";
  op: TreeOperation;
  key: number;
};
export type Run = ListRun | TreeRun;
export const initialList: ListRun = { kind: "list", values: listSeed };
export const initialTree: TreeRun = {
  kind: "tree",
  shape: "balanced",
  op: "search",
  key: 10,
};
export function execute(run: Run) {
  return run.kind === "list"
    ? listTrace(run.values)
    : treeTrace(run.shape === "chain" ? ordered : balanced, run.key, run.op);
}
export function readValues(input: string) {
  if (input.length > 70) return null;
  // The range hint uses a mathematical minus sign, which people may paste.
  const raw = input.trim().replaceAll("−", "-");
  if (!raw) return [];
  const tokens = raw.split(",").map((token) => token.trim());
  return tokens.length <= 6 &&
    tokens.every((token) => /^[+-]?\d{1,2}$/.test(token))
    ? tokens.map(Number)
    : null;
}
export function linkTo(run: Run, step: number) {
  const params = new URLSearchParams(
    run.kind === "list"
      ? { values: run.values.join(",") }
      : { shape: run.shape, op: run.op, key: String(run.key) },
  );
  params.set("step", String(step));
  return "/engineering/structures/?" + params.toString() + "#" + run.kind;
}
export function readRun(hash: string, search: string) {
  if ((hash !== "#list" && hash !== "#tree") || !search) return null;
  const names =
    hash === "#list" ? ["values", "step"] : ["shape", "op", "key", "step"];
  const stateFields = ["values", "shape", "op", "key", "step"];
  const params = new URLSearchParams();
  for (const [name, value] of new URLSearchParams(search)) {
    // Shared links may acquire referral parameters after they leave the site.
    if (!stateFields.includes(name)) continue;
    if (!names.includes(name) || params.has(name)) return null;
    params.set(name, value);
  }
  if (!params.size || params.toString().length > 180) return null;
  const rawStep = params.get("step") ?? "0";
  if (!/^\d{1,2}$/.test(rawStep)) return null;
  let run: Run;
  if (hash === "#list") {
    const values = readValues(params.get("values") ?? listSeed.join(","));
    if (values === null) return null;
    run = { kind: "list", values };
  } else {
    const shape = params.get("shape") ?? "balanced",
      op = params.get("op") ?? "search",
      key = params.get("key") ?? "10";
    if (
      (shape !== "balanced" && shape !== "chain") ||
      (op !== "insert" && op !== "search") ||
      !/^[+-]?\d{1,2}$/.test(key)
    )
      return null;
    run = { kind: "tree", shape, op, key: Number(key) };
  }
  const step = Number(rawStep);
  return step < execute(run).length ? { run, step } : null;
}
