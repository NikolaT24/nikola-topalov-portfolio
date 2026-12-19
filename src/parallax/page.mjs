import { describe, incident, orders } from "./src/scene.ts";
export const repo = "https://github.com/NikolaT24/Parallax";
export const evidence = repo + "/actions/runs/50446168020/job/155653628052";
export function article(de = false, hosted = false) {
  const t = (en, ger) => (de ? ger : en);
  const initial = describe(incident, de);
  const link = (url, caption) =>
    '<a href="' +
    url +
    '" rel="noopener noreferrer" target="_blank">' +
    caption +
    "</a>";
  const row = (id, label, time, val) =>
    `<div class="px-track"><b>${id}</b><span>${label}</span><div class="px-scale"><i id="px-${id.toLowerCase()}"><strong id="px-${id.toLowerCase()}-value">${val}</strong></i></div><code id="px-${id.toLowerCase()}-time">${time}</code></div>`;
  return `<article class="px">
 <header class="px-title"><div><p class="px-over">${t("Distributed systems", "Verteilte Systeme")} / Kubernetes</p><h1>Para<em>llax</em></h1></div>
 <div><p><strong>${t("A star appears in the archive. One request later, it’s gone.", "Ein Stern erscheint im Archiv. Eine Anfrage später ist er verschwunden.")}</strong> ${t("A telescope is publishing a new image. Reader A sees the star. Reader B asks later and gets the old sky. Could both replies come from one atomic register?", "Ein Teleskop veröffentlicht ein Bild. Leser A sieht den Stern. Leser B fragt danach und erhält das alte Bild. Können beide Antworten von einem atomaren Register stammen?")}</p>
 <div class="px-links">${link(repo, "GitHub")}<a href="#cluster">${t("Kubernetes run", "Kubernetes-Test")}</a>${hosted ? '<a href="/downloads/parallax.zip" download>' + t("Download ZIP", "ZIP herunterladen") + "</a>" : link("https://nikolatopalov.com/", "Portfolio")}</div></div></header>
 <section class="px-lab" id="experiment" aria-labelledby="px-head"><div id="px-lab" data-legal="false" data-policy="local">
 <div class="px-top"><h2 id="px-head">${t("The vanishing star", "Der verschwundene Stern")}</h2><span id="px-source">${initial.source}</span></div>
 <p hidden role="status" id="px-invalid">${t("Invalid link. Showing the recorded incident.", "Ungültiger Link. Das aufgezeichnete Beispiel wird angezeigt.")}</p>
 <div class="px-grid">
 <div class="px-console">
 <div class="px-scope"><img src="${hosted ? "/media/prints/parallax.svg" : "parallax.svg"}" width="900" height="560" alt="${t("In the original trace, A sees a new star and B reads the old sky.", "Im ursprünglichen Ablauf sieht A den neuen Stern und B den alten Himmel.")}"></div>
 <p class="px-small">${t("Recorded incident · 0 = old sky, 1 = new star", "Beobachteter Fall · 0 = alter Himmel, 1 = neuer Stern")}</p>
 </div>
 <div class="px-controls">
 <div id="px-graph" role="img" aria-label="${initial.timeline}"><div class="px-ticks" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((x) => "<span>" + x + "</span>").join("")}</div>
 ${row("W", t("Publish", "Schreiben"), "[0, 5)", 1)}
 ${row("A", t("Read", "Lesen"), "[1, 2)", 1)}
 ${row("B", t("Read", "Lesen"), "[3, 4)", 0)}
 </div>
 <div hidden data-px-js>
 <label for="px-range">${t("Move B’s start", "Start von B verschieben")} <strong id="px-start">3</strong></label>
 <input type="range" min="0" max="3" step="1" value="3" id="px-range">
 <div class="px-choices" role="group" aria-label="${t("What B reads", "Was B liest")}">
 <button id="px-local" aria-pressed="true">${t("Local copy", "Lokale Kopie")} · 0</button>
 <button id="px-primary" aria-pressed="false">${t("Primary", "Primärserver")} · 1</button>
 <button id="px-unwritten" aria-pressed="false">${t("Unwritten", "Nie geschrieben")} · 2</button>
 </div>
 </div>
 <div class="px-result" role="status" aria-atomic="true">
 <div class="px-top"><h3 id="px-verdict">${initial.label}</h3><span><b id="px-count">0 / 6</b> ${t("valid orders", "gültig")}</span></div>
 <p id="px-why">${initial.explanation}</p>
 <div class="px-top px-basis"><span id="px-edge">${initial.edge}</span><strong id="px-order">B → W → A</strong></div></div>
 <div class="px-links" hidden data-px-js><button id="px-overlap">${t("Overlap the reads", "Zugriffe überlappen")}</button><button id="px-reset">${t("Reset", "Zurücksetzen")}</button><a id="px-share" href="?start=3&amp;mode=local#experiment">${t("Link to this run", "Link zum Ablauf")}</a></div>
 </div></div>
 <details><summary>${t("Inspect all six possible orders", "Alle sechs Reihenfolgen prüfen")}</summary><div class="px-orders">${orders.map((o, i) => `<div><code>${Array.from(o).join(" → ")}</code><span id="px-${o}">${initial.attempts[i] === "time" ? t("Breaks time order", "Zeitkonflikt") : t("Wrong value", "Falscher Wert")}</span></div>`).join("")}</div></details>
 </div></section>
 <div class="px-notes"><section><h2>${t("One tick changes the proof", "Ein Takt ändert den Beweis")}</h2>
 <p>${t("Move B’s start to 2. A has already finished, so the contradiction remains. At 1, the reads overlap. B can now take effect before the write and A after it, even if B replies last.", "Verschieben Sie den Start von B auf 2. A ist bereits fertig, der Widerspruch bleibt. Bei 1 überschneiden sich die Zugriffe. Jetzt kann B vor dem Schreiben lesen und A danach, auch wenn B zuletzt antwortet.")}</p>
 <p>${t("This is linearizability. Each call must appear to take effect at one instant during its interval. The checker uses a single recorder. It treats an end and a start at the same tick as finish first.", "Das ist Linearisierbarkeit. Jede Operation muss sich so erklären lassen, als hätte sie zu einem einzigen Zeitpunkt innerhalb ihres Intervalls stattgefunden. Ein einziger Beobachter protokolliert die Ereignisse. Bei Gleichstand zählt das Ende vor dem Start.")}</p>
 </section><section id="cluster"><h2>${t("Two pods, one clock", "Zwei Pods, eine Uhr")}</h2>
 <p>${t("I held a write open between two Kubernetes pods and recorded both reads before releasing it. Local reads returned 1 then 0. Forwarding the second request to the primary returned 1 twice. The timing slider explores alternatives to that recording.", "Ich hielt einen Schreibvorgang zwischen zwei Kubernetes-Pods offen und protokollierte die beiden Lesezugriffe. Lokal las ich erst 1 und dann 0. Als ich die zweite Anfrage an den Primärserver weiterleitete, erhielt ich zweimal 1. Der Regler simuliert andere Zeitabläufe.")}</p>
 <p>${t("The star is fictional. The requests ran over HTTP in a disposable cluster. One passing trace says nothing about untested schedules.", "Der Stern ist erfunden. Die Anfragen liefen über HTTP in einem temporären Cluster. Ein gültiger Ablauf liefert keine Garantie für andere Zeitpläne.")}</p>
 <div class="px-links">${link(evidence, t("Read the run log", "Protokoll ansehen"))}${link(repo + "/tree/main/lab", t("Reproduce the lab", "Versuch wiederholen"))}</div></section></div>
 <section class="px-review" hidden data-px-js><h2>${t("Would you trust this explanation?", "Ist diese Erklärung schlüssig?")}</h2>
 <p>${t("An AI assistant suggests B → W → A. That explains the values. Check the timing too. Try another order, or paste a synthetic trace from the lab. The editor runs locally and stays separate from the slider.", "Ein KI-Assistent schlägt B → W → A vor. Das erklärt die Werte. Prüfen Sie auch die Zeitfolge. Testen Sie andere Reihenfolgen oder fügen Sie einen synthetischen Ablauf aus dem Labor ein. Der Editor arbeitet lokal und unabhängig vom Regler.")}</p>
 <div class="px-inspect"><div>
 <label for="px-editor">${t("Trace JSON · up to 12 calls", "JSON-Protokoll · bis zu 12 Aufrufe")}</label>
 <textarea id="px-editor" rows="8" maxlength="16384" spellcheck="false"></textarea>
 <button id="px-load">${t("Load current timeline", "Aktuellen Ablauf laden")}</button></div><div>
 <label for="px-proposal">${t("Proposed order · optional", "Vorschlag · optional")}</label>
 <input id="px-proposal" type="text" autocomplete="off" spellcheck="false" maxlength="256" value="B W A">
 <button id="px-check">${t("Check the explanation", "Erklärung prüfen")}</button>
 <p id="px-diagnosis" role="status"></p><div class="px-links">${link(repo + "/blob/main/docs/review.md", t("AI review protocol", "KI-Prüfverfahren"))}${link(repo + "/blob/main/docs/API.md", "HTTP API")}</div></div></div>
 <details><summary>${t("Hand the timeline to a teammate", "Zeitablauf im Team teilen")}</summary><label for="px-report">${t("Review note · timeline only", "Übergabe · nur der Zeitablauf")}</label><textarea rows="7" readonly id="px-report"></textarea><button id="px-copy">${t("Copy note", "Notiz kopieren")}</button> <span id="px-copied" role="status"></span></details>
 </section></article>`;
}
