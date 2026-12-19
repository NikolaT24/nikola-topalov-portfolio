import { analyze, type Mode, type Trace } from "./keyframe/model.ts";

export type Scenario = { mode: Mode; cut: number; rollout: boolean };
export const initial: Scenario = { mode: "poll", cut: 4, rollout: false };
export const modes: readonly Mode[] = ["poll", "read", "env", "subpath"];

// A pasted URL must describe one unambiguous scenario. Reject the entire
// experiment on duplicate or malformed settings, keeping the rest of the URL.
export function readScenario(query: URLSearchParams): Scenario | null {
  const keys = ["mode", "cut", "rollout"];
  if (keys.some((key) => query.getAll(key).length > 1)) return null;
  const mode = modes.find(
    (item) => item === (query.get("mode") ?? initial.mode),
  );
  const tick = query.get("cut") ?? String(initial.cut);
  const replace = query.get("rollout") ?? "0";
  if (!mode || !/^(?:[0-9]|10)$/.test(tick) || !["0", "1"].includes(replace))
    return null;
  return { mode, cut: Number(tick), rollout: replace === "1" };
}

const letters = ["A", "B", "C"];
const axis = Array.from({ length: 11 }, (_, i) => i);
const percent = (tick: number) => tick * 10 + "%";

function lanes(trace: Trace, cut: number, de: boolean) {
  return trace
    .map(({ mount, loaded }, i) => {
      const current = loaded !== null && loaded <= cut;
      const when = loaded ?? (de ? "nie" : "never");
      const label = de
        ? `Datei ab Takt ${mount}, v2 in der Anwendung ab Takt ${when}.`
        : `File at tick ${mount}, application uses v2 at tick ${when}.`;
      const detail =
        loaded === null
          ? de
            ? `Datei bei Takt ${mount}, Anwendung bleibt bei v1.`
            : `File at tick ${mount}, application stays on v1.`
          : label;
      return `<li><span class="kf-pod">${letters[i]}</span><span class="sr">${detail}</span>
      <span class="kf-lane" aria-hidden="true">
        <i class="kf-old" style="width:${percent(loaded ?? 10)}"></i>
        ${loaded !== null ? `<i class="kf-new" style="left:${percent(loaded)}"></i>` : ""}
        <i class="kf-mount" style="left:${percent(mount)}"></i>
        ${loaded !== null ? `<i class="kf-load" style="left:${percent(loaded)}"></i>` : ""}
      </span>
      <span class="kf-version" data-old="${!current}"><var>v</var><sub>${current ? 2 : 1}</sub></span></li>`;
    })
    .join("");
}

function panel(trace: Trace, cut: number, success: boolean, de: boolean) {
  const status = success
    ? de
      ? "Alle drei erfolgreich"
      : "All three sign in"
    : cut === 0
      ? de
        ? "Alle drei scheitern"
        : "All three fail"
      : de
        ? "Pod C scheitert"
        : "Pod C fails";
  return `<section class="kf-run" data-pass="${success}">
    <h3><span aria-hidden="true">${success ? "✓" : "×"}</span>${status}</h3>
    <div class="kf-trace" style="--cut:${percent(cut)}"><div class="kf-scale" aria-hidden="true">${axis.map((t) => `<span ${t === cut ? 'class="kf-now"' : ""} style="left:${percent(t)}">${t}</span>`).join("")}</div>
    <ol>${lanes(trace, cut, de)}</ol></div></section>`;
}

export function present(s: Scenario, de: boolean) {
  const { mode, cut, rollout } = s;
  const report = analyze(mode, cut, rollout);
  const { passing, failing, earliest, failed, paired, total, histogram } =
    report;
  const tr = (en: string, german: string) => (de ? german : en);
  const number = new Intl.NumberFormat(de ? "de-DE" : "en-US").format;
  let reason: string;
  if (cut === 0) {
    reason = tr(
      "At publication, no pod has the new file yet. Every fresh login uses v1.",
      "Bei der Veröffentlichung hat noch kein Pod die neue Datei. Jede neue Anmeldung verwendet v1.",
    );
  } else if (passing && failing) {
    const a = passing[2],
      b = failing[2];
    reason = paired
      ? tr(
          `Only C’s polling time changes. The same file arrives at tick ${a.mount} in both runs. C loads it at ${a.loaded} in the first run and at ${b.loaded} in the second.`,
          `Nur der Lesezeitpunkt von C ändert sich. Die Datei trifft beide Male bei Takt ${a.mount} ein. C lädt sie im ersten Lauf bei Takt ${a.loaded}, im zweiten bei Takt ${b.loaded}.`,
        )
      : tr(
          `Only C’s file delivery changes, from tick ${a.mount} to ${b.mount}. Reading on every request removes the polling delay, but the file still has to arrive.`,
          `Nur die Zustellung an C verschiebt sich von Takt ${a.mount} auf ${b.mount}. Wer bei jeder Anfrage liest, wartet nur noch auf die Datei.`,
        );
  } else if (failed === 0) {
    reason = tr(
      `Every schedule passes at tick ${cut}. Move back to tick ${earliest! - 1} to find a failing run. The chart shows one of the last pods to switch.`,
      `Bei Takt ${cut} gelingen alle Anmeldungen. Bei Takt ${earliest! - 1} gibt es noch Fehler. Die Grafik zeigt einen der letzten Wechsel.`,
    );
  } else {
    const source =
      mode === "env"
        ? tr("environment variable", "Umgebungsvariable")
        : "subPath";
    reason = rollout
      ? tr(
          `C still uses v1 through its ${source}. Its replacement starts with v2 at tick 7.`,
          `C verwendet über ${source} weiterhin v1. Der Ersatz-Pod startet bei Takt 7 mit v2.`,
        )
      : tr(
          `C keeps v1 through its ${source}. Waiting cannot refresh that reader. Replace the pods to give C a new startup value.`,
          `C behält v1 über ${source}. Warten hilft hier nicht. Ersetzen Sie die Pods, damit C mit dem neuen Wert startet.`,
        );
  }
  const stat = tr(
    `${number(failed)} of ${number(total)} schedules fail at tick ${cut}.`,
    `Bei Takt ${cut} scheitern ${number(failed)} von ${number(total)} Abläufen.`,
  );
  const limit =
    earliest === null
      ? tr("No finite cutover", "Kein endlicher Zeitpunkt")
      : tr(
          `All pass from tick ${earliest}`,
          `Alle erfolgreich ab Takt ${earliest}`,
        );
  const bars = histogram
    .map(
      (n, t) =>
        `<i data-cut="${cut === t}" data-zero="${n === 0}" style="height:${(100 * n) / total}%"></i>`,
    )
    .join("");
  const panels = [
    passing ? panel(passing, cut, true, de) : "",
    failing ? panel(failing, cut, false, de) : "",
  ].join("");
  return { stat, limit, bars, panels, reason, report };
}
