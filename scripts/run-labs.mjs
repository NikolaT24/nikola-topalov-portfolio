import { explore } from "../src/engineering/concurrency.ts";
import {
  orient,
  exactProducts,
  signLabel,
  verifyKernel,
} from "../src/engineering/precision.ts";
const [name, ...args] = process.argv.slice(2);
function report(value) {
  console.log(
    JSON.stringify(
      value,
      (_, v) => (typeof v === "bigint" ? v.toString() : v),
      2,
    ),
  );
}
try {
  if (name === "race" && args.length <= 1) {
    const clients = Number(args[0] ?? 2);
    report({
      clients,
      split: explore(clients, "split"),
      cas: explore(clients, "cas"),
    });
  } else if (name === "verify" && args.length <= 1) {
    report(verifyKernel(Number(args[0] ?? 42)));
  } else if (name === "orient" && args.length === 6) {
    const v = args.map(Number),
      points = [
        [v[0], v[1]],
        [v[2], v[3]],
        [v[4], v[5]],
      ];
    const r = orient(points),
      [p, q] = exactProducts(points);
    report({
      points,
      fastDeterminant: r.determinant,
      exactDeterminant: p - q,
      turn: signLabel(r.sign),
      path: r.path,
      errorBound: r.bound,
    });
  } else
    throw new RangeError(
      "Use: race [2|3|4], verify [uint32 seed], or orient ax ay bx by cx cy.",
    );
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
