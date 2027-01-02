import auth from "../src/keyframe/auth-observed.json" with { type: "json" };
import record from "../src/keyframe/lab/observed.json" with { type: "json" };
import { page, externalHref } from "./layout.mjs";
import { projectNavigation } from "./project-navigation.mjs";
import { initial, modes, present } from "../src/keyframe-view.ts";
import { github } from "../src/catalog.ts";
const project = github + "/nikola-topalov-portfolio";
const code = github + "/Keyframe";
const run = project + "/actions/runs/" + record.run + "/job/" + record.job;
const stages = {
  startup: ["Startup", "Start"],
  projected: ["File updated", "Datei aktualisiert"],
  reloaded: ["After SIGHUP", "Nach SIGHUP"],
  replaced: ["New pod", "Neuer Pod"],
};
// Read the actual kind observations. Model ticks are deliberately independent.
const observations = record.observations.map(
  ({ stage, seconds, volume, loaded, environment, subPath }) => [
    seconds,
    ...stages[stage],
    ...[volume, loaded, environment, subPath].map((value) => {
      if (value !== "old" && value !== "new")
        throw new Error("Unrecognized cluster observation");
      return value === "old" ? 1 : 2;
    }),
  ],
);
export function keyframePage(language = "en") {
  const de = language === "de";
  const t = (en, german) => (de ? german : en);
  const result = present(initial, de);
  const versions = (text) =>
    text.replace(/\bv([12])\b/g, "<var>v</var><sub>$1</sub>");
  const prose = (en, german) => versions(t(en, german));
  const options = [
    t("Poll every 4 ticks", "Alle 4 Takte lesen"),
    t("Read per request", "Bei jeder Anfrage lesen"),
    t("C uses an environment variable", "C liest eine Umgebungsvariable"),
    t("C uses subPath", "C nutzt subPath"),
  ];
  const labels = {
    volume: t("File", "Datei"),
    loaded: "Cache",
    environment: t("Environment", "Umgebung"),
    subPath: "subPath",
  };
  const authRows = Object.entries(labels)
    .map(([key, label]) => {
      const { failures, recoveryMs } = auth.early.metrics[key];
      // The shared translator localizes English numeric strings exactly once.
      const duration =
        recoveryMs === null ? "—" : recoveryMs.toLocaleString("en") + " ms";
      return `<tr><th scope="row">${label}</th><td>${failures}</td><td>${duration}</td></tr>`;
    })
    .join("");
  const title = t(
    "Keyframe · Kubernetes Secret rotation",
    "Keyframe · Rotation von Kubernetes-Secrets",
  );
  const description = t(
    "Compare two Kubernetes Secret rotations that look identical on disk. Change one read to see why only one login fails.",
    "Zwei Rotationen eines Kubernetes-Secrets sehen auf der Festplatte gleich aus. Ein einziger Lesezeitpunkt entscheidet, ob die Anmeldung gelingt.",
  );
  return page({
    title: title + " — Nikola Topalov",
    description,
    path: "/work/keyframe/",
    active: "Work",
    entry: "entries/keyframe",
    styles: ["keyframe"],
    body: `<main id="main" class="kf-main"><div class="wrap kf-wrap">
      <header class="kf-heading">
        <div><p class="kf-topic">${t("Kubernetes Secrets · Docker", "Kubernetes-Secrets · Docker")}</p>
        <h1>Key<em>frame</em></h1></div>
        <div class="kf-intro">
        <p><strong>${t("All three pods have the new file. Can we retire the old key?", "Alle drei Pods haben die neue Datei. Kann der alte Schlüssel weg?")}</strong> ${t("I built a model that changes one read to turn a successful login into a failure. Then I checked what a running container actually sees.", "Ich habe ein Modell gebaut, in dem ein einziger Lesezeitpunkt über die Anmeldung entscheidet. Dann habe ich geprüft, was ein laufender Container tatsächlich sieht.")}</p>
        <div class="kf-links"><a ${externalHref(code)}>GitHub</a><a href="#cluster">${t("Cluster results", "Cluster-Ergebnisse")}</a><a href="#authentication">${t("Login results", "Anmeldetests")}</a><a href="/downloads/keyframe.zip" download>${t("Download ZIP", "ZIP herunterladen")}</a></div>
        </div></header>
      <section id="experiment" class="kf-lab" aria-labelledby="kf-heading">
        <div class="kf-top"><h2 id="kf-heading">${t("Rotate the key", "Schlüssel wechseln")}</h2><p>${t("Simulation · 3 pods · 4,096 schedules", "Simulation · 3 Pods · 4.096 Abläufe")}</p></div>
        <div class="kf-layout">
          <div class="kf-controls" id="kf-controls" hidden>
            <div class="kf-slider">
              <label for="kf-cut"><span>${prose("Retire v1 at tick", "v1 sperren bei Takt")}</span> <span id="kf-tick">4</span></label>
              <div id="kf-bars" aria-hidden="true">${result.bars}</div>
              <input type="range" id="kf-cut" min="0" max="10" step="1" value="4" aria-describedby="kf-bars-info">
              <div class="kf-bar-label"><span>0</span><span id="kf-bars-info">${t("Bar height = failures", "Balkenhöhe = Fehlerzahl")}</span><span>10</span></div>
            </div>
            <div role="group" id="kf-modes" aria-label="${t("How the pods read v2", "Wie die Pods v2 lesen")}">
              ${modes.map((mode, i) => `<button type="button" data-mode="${mode}" aria-pressed="${mode === "poll"}">${options[i]}</button>`).join("")}
            </div>
            <label class="kf-check"><input id="kf-rollout" type="checkbox">${t("Replace pods at 5, 6, 7", "Pods bei 5, 6, 7 ersetzen")}</label>
            <div class="kf-utilities"><button id="kf-reset">${t("Reset", "Zurücksetzen")}</button><a id="kf-link" href="?mode=poll&amp;cut=4&amp;rollout=0#experiment">${t("Link to this run", "Link zum Lauf")}</a></div>
          </div>
          <div class="kf-results">
            <p id="kf-message" role="status" hidden>${t("Invalid link settings. Showing the original example.", "Ungültige Einstellungen im Link. Das Ausgangsbeispiel wird angezeigt.")}</p>
            <div class="kf-summary" role="status" aria-atomic="true">
              <p id="kf-stat">${result.stat}</p><p id="kf-limit">${result.limit}</p>
            </div>
            <div class="kf-legend"><span><i class="kf-mount"></i><span>${prose("File gets v2", "Datei erhält v2")}</span></span><span><i class="kf-load"></i><span>${prose("App uses v2", "App nutzt v2")}</span></span><span><i class="kf-cut"></i><span>${prose("v1 retired", "v1 gesperrt")}</span></span></div>
            <div id="kf-runs">${result.panels}</div>
            <p id="kf-reason">${versions(result.reason)}</p>
            <button type="button" id="kf-bound" class="js-only">${t("Find the first safe tick", "Ersten sicheren Takt finden")}</button>
            <noscript><p>${t("This is the default example. Enable JavaScript to change the timing or use the downloadable CLI.", "Dies ist das Ausgangsbeispiel. Aktivieren Sie JavaScript oder nutzen Sie das herunterladbare CLI, um die Zeiten zu ändern.")}</p></noscript>
          </div>
        </div>
      </section>
      <div class="kf-under">
        <p>${prose("A run fails if any pod uses v1 for a fresh login after retirement. Ticks are model steps, not seconds.", "Ein Ablauf scheitert, wenn ein Pod nach der Sperrung eine neue Anmeldung mit v1 versucht. Takte sind Modellschritte und keine Sekunden.")}</p>
        <details><summary>${t("How I counted the schedules", "Wie ich die Abläufe gezählt habe")}</summary>
          <p>${prose("I publish v2 at tick 0. Each pod has four possible delivery ticks (1–4) and four polling offsets (0–3). That gives 16³ = 4,096 combinations. I keep unused offsets in the count so every policy faces the same inputs. These counts do not estimate real-world failure rates.", "Bei Takt 0 veröffentliche ich v2. Pro Pod gibt es vier mögliche Zustellzeiten (1–4) und vier Lesephasen (0–3). Das ergibt 16³ = 4.096 Kombinationen. Auch ungenutzte Phasen zählen, damit jede Strategie dieselben Eingaben erhält. Daraus lässt sich keine reale Fehlerquote ableiten.")}</p>
          <p>${prose("Each tick delivers files, processes reads, replaces any scheduled pod, retires v1 if due and tests a new login. A poll at the exact moment of delivery sees v2. With polling, 10 of 16 choices per pod succeed by tick 4. That leaves 4,096 − 10³ = 3,096 failing schedules.", "Jeder Takt beginnt mit der Zustellung. Danach folgen Lesen, geplanter Pod-Ersatz, gegebenenfalls die Sperre von v1 und eine neue Anmeldung. Wer bei Zustellung liest, erhält v2. Bei periodischem Lesen funktionieren bis Takt 4 je Pod 10 von 16 Varianten. Damit scheitern 4.096 − 10³ = 3.096 Abläufe.")}</p>
          <p>${prose("In the last two modes, A and B keep polling. C has a separate full volume for observation but reads its credential from the environment or a subPath mount. Replacement starts A, B and C with v2 at ticks 5, 6 and 7. I assume instant replacement and exclude existing sessions, delayed shutdown and failed rollouts.", "In den letzten beiden Modi lesen A und B weiterhin alle vier Takte. C hat ein separates Volume zur Beobachtung, nutzt aber die Umgebungsvariable oder einen subPath-Mount. Die Ersatz-Pods A, B und C starten bei 5, 6 und 7 mit v2. Ich nehme einen sofortigen Wechsel an. Bestehende Sitzungen, verzögertes Herunterfahren und fehlgeschlagene Rollouts bleiben außen vor.")}</p>
          <p>${t("Replay these settings in the extracted ZIP with Node.js 24.3 or later.", "Mit Node.js ab 24.3 lässt sich der Lauf im entpackten ZIP wiederholen.")}</p><code id="kf-cli">node cli.mjs poll 4</code>
        </details>
      </div>
      <section class="kf-cluster" id="cluster" aria-labelledby="kf-cluster-title">
        <div><p class="kf-topic">${t("Docker · kind · Kubernetes", "Docker · kind · Kubernetes")}</p>
        <h2 id="kf-cluster-title">${t("One Secret, <em>four readers</em>", "Ein Secret, <em>vier Leser</em>")}</h2>
        <p>${prose("I rotated a synthetic marker in a disposable cluster. After 65 seconds the file showed v2. My process still held v1 until it handled SIGHUP. Only the replacement pod saw v2 through all four readers.", "Ich habe in einem temporären Cluster einen Testwert gewechselt. Nach 65 Sekunden zeigte die Datei v2. Mein Prozess behielt v1, bis er SIGHUP verarbeitete. Erst im Ersatz-Pod lieferten alle vier Zugriffe v2.")}</p>
        <div class="kf-links"><a ${externalHref(run)}>${t("Run log", "Laufprotokoll")}</a><a ${externalHref(code + "/tree/main/lab")}>${t("Run the lab", "Labor ausführen")}</a></div></div>
        <div class="kf-observations">
        <table><caption class="sr">${t("Observed credential generations by reader", "Beobachtete Versionen nach Zugriff")}</caption><thead><tr><th scope="col">${t("Observation", "Beobachtung")}</th>${[t("File", "Datei"), "Cache", "Env", "subPath"].map((item) => `<th scope="col">${item}</th>`).join("")}</tr></thead>
        <tbody>${observations.map(([time, en, ger, ...values]) => `<tr><th scope="row"><span>+${time} s</span>${t(en, ger)}</th>${values.map((v) => `<td><span data-v="${v}"><var>v</var><sub>${v}</sub></span></td>`).join("")}</tr>`).join("")}</tbody></table>
        <p>${t("Times show when this run observed each state. Kubernetes does not promise a fixed delivery time. This run tracked versions only.", "Die Zeiten stammen aus diesem einen Versuch. Kubernetes garantiert keine feste Zustelldauer. Dieser Lauf erfasste nur Versionen.")}</p></div>
      </section>
      <section id="authentication" class="kf-cluster" aria-labelledby="kf-auth-title">
        <div>
          <p class="kf-topic">HTTP · Kubernetes · kind</p>
          <h2 id="kf-auth-title">${t("When did logins <em>fail?</em>", "Wann scheiterten die <em>Anmeldungen?</em>")}</h2>
          <p>${prose("At six checkpoints, each reader tried to sign in to a local test service. When I retired v1 as soon as the file changed, three requests failed. SIGHUP fixed the cache. The environment and subPath still failed until the pod was replaced.", "An sechs Messpunkten versuchte jeder Leser, sich bei einem lokalen Testdienst anzumelden. Als ich v1 direkt nach dem Dateiwechsel sperrte, scheiterten drei Anfragen. Nach SIGHUP funktionierte der Cache wieder. Die Zugriffe über die Umgebungsvariable und subPath gelangen erst im neuen Pod.")}</p>
          <p>${t("In a second cluster I waited until the new pod was ready. All 24 logins succeeded.", "Im zweiten Cluster habe ich gewartet, bis der neue Pod bereit war. Alle 24 Anmeldungen gelangen.")}</p>
          <div class="kf-links">
            <a ${externalHref(code + "/actions/runs/" + auth.run)}>${t("Both run logs", "Beide Laufprotokolle")}</a>
            <a ${externalHref(code + "/blob/main/lab/README.md#authentication-experiment")}>${t("Reproduce the results", "Ergebnisse nachstellen")}</a>
          </div>
        </div>
        <div class="kf-auth-results">
          <dl>${[auth.early, auth.deferred].map(({ totals }, i) => `<div><dt>${i ? t("Rejected with deferred retirement", "Abgelehnt bei später Sperre") : t("Rejected with early retirement", "Abgelehnt bei früher Sperre")}</dt><dd>${totals.failures} / ${totals.attempts}</dd></div>`).join("")}</dl>
          <table>
            <caption>${t("Early retirement · four readers", "Frühe Sperre · vier Leser")}</caption>
            <thead><tr><th scope="col">${t("Reader", "Leser")}</th><th scope="col">HTTP 401</th><th scope="col">${t("Recovery", "Bis zum Erfolg")}</th></tr></thead>
            <tbody>${authRows}</tbody>
          </table>
          <p>${t("I measured recovery from the first HTTP 401 to the next 204. The times include the gaps between checks and the rollout. The simulation above uses its own clock.", "Gemessen wurde die Zeit vom ersten beobachteten HTTP 401 bis zum nächsten HTTP 204. Die Abstände zwischen den Messungen und der Pod-Wechsel zählen mit. Beide Läufe sind unabhängig von der Simulation oben.")}</p>
        </div>
      </section>
      ${projectNavigation("keyframe")}
    </div></main>`,
  });
}
