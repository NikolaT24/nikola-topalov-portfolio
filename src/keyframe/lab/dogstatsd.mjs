import { createSocket } from "node:dgram";
import { readers } from "./experiment.mjs";

// Called only with completed, validated trials. No pod IDs or free-form tags.
export function datagrams({ mode, policy, metrics }) {
  const lines = [];
  for (const reader of readers) {
    const tags = `|#mode:${mode},policy:${policy},reader:${reader.toLowerCase()}`;
    const { attempts, failures, errors, recoveryMs } = metrics[reader];
    for (const [name, value] of Object.entries({
      attempts,
      failures,
      errors,
    })) {
      lines.push(`keyframe.auth.${name}:${value}|c${tags}`);
    }
    if (recoveryMs !== null)
      lines.push(`keyframe.auth.recovery_ms:${recoveryMs}|g${tags}`);
  }
  return lines;
}

export async function sendMetrics(reports, port = 8125) {
  const socket = createSocket("udp4");
  try {
    for (const report of reports) {
      for (const line of datagrams(report)) {
        await new Promise((resolve, reject) => {
          socket.send(line, port, "127.0.0.1", (err) =>
            err ? reject(err) : resolve(),
          );
        });
      }
    }
  } finally {
    socket.close();
  }
}
