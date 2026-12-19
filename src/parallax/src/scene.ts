import { analyze, verify, type Trace } from "./checker.ts";
export const versions = ["local", "primary", "unwritten"] as const;
export type Settings = { start: number; mode: (typeof versions)[number] };
export const incident: Settings = { start: 3, mode: "local" };
export const orders = ["BWA", "WAB", "AWB", "ABW", "BAW", "WBA"] as const;
export function settings(params: URLSearchParams): Settings | null {
  const time = params.get("start") ?? "3";
  const mode = versions.find((m) => m === (params.get("mode") ?? "local"));
  if (
    !mode ||
    !/^[0-3]$/.test(time) ||
    ["mode", "start"].some((k) => params.getAll(k).length > 1)
  )
    return null;
  return { start: Number(time), mode };
}
export function traceFor({ start, mode }: Settings): Trace {
  return {
    initial: 0,
    ops: [
      { id: "W", kind: "write", value: 1, start: 0, end: 5 },
      { id: "A", kind: "read", value: 1, start: 1, end: 2 },
      { id: "B", kind: "read", value: versions.indexOf(mode), start, end: 4 },
    ],
  };
}
export function describe(settings: Settings, de = false) {
  const t = (en: string, ger: string) => (de ? ger : en);
  const trace = traceFor(settings);
  const analysis = analyze(trace);
  const attempts = orders.map(
    (order) => verify(trace, Array.from(order)).reason,
  );
  const count = attempts.filter((x) => x === "ok").length;
  const label = analysis.legal
    ? t("Possible", "Möglich")
    : t("Impossible", "Unmöglich");
  const explanation =
    settings.mode === "unwritten"
      ? t(
          "B returns 2. The image starts at 0 and the only write publishes 1. No change in timing can produce 2.",
          "B liefert 2. Das Bild beginnt bei 0 und der einzige Schreibvorgang veröffentlicht 1. Kein zeitlicher Ablauf kann 2 liefern.",
        )
      : settings.mode === "primary"
        ? t(
            "Both readers see 1. The write can take effect before either read, even while the writer waits for a reply.",
            "Beide lesen 1. Die Änderung kann vor beiden Lesezugriffen wirksam sein, während der Autor noch auf die Antwort wartet.",
          )
        : analysis.legal
          ? t(
              "The reads overlap. B can read the old image before W takes effect, even though A replies first.",
              "Die Lesezugriffe überschneiden sich. B kann das alte Bild vor der Änderung lesen, obwohl A zuerst antwortet.",
            )
          : t(
              "The values require B → W → A. But A has finished when B starts, so time requires A → B. Those arrows form a cycle.",
              "Die Werte verlangen B → W → A. Doch A ist schon abgeschlossen, wenn B beginnt. Damit gilt A → B. Die Pfeile bilden einen Zyklus.",
            );
  const edge =
    analysis.cost === null
      ? t("No value-compatible order", "Keine Reihenfolge erklärt die Werte")
      : analysis.legal
        ? t("One valid order", "Eine gültige Reihenfolge")
        : t("Values alone", "Nur nach Werten");
  const timeline = trace.ops
    .map((op) => op.id + " [" + op.start + ", " + op.end + ") = " + op.value)
    .join("  ·  ");
  const source =
    settings.mode === "unwritten" || settings.start !== 3
      ? t("What if", "Simulation")
      : t("Cluster replay", "Cluster-Protokoll");
  const question =
    settings.mode === "unwritten"
      ? t(
          "Which writer or log entry is missing?",
          "Welcher Schreibvorgang oder Logeintrag fehlt?",
        )
      : t(
          "Must readers see one atomic image, or may replicas lag?",
          "Benötigen alle Leser eine atomare Sicht oder dürfen Replikate hinterherhinken?",
        );
  return {
    trace,
    analysis,
    attempts,
    count,
    label,
    explanation,
    edge,
    timeline,
    source,
    question,
  };
}
