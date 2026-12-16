import { escape, externalHref } from "./layout.mjs";
import { github } from "../src/catalog.ts";
import study from "./paper-trail/standalone/benchmark/results.json" with { type: "json" };
import examples from "./paper-trail/standalone/benchmark/examples.json" with { type: "json" };

const record =
  "https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/";
const method = github + "/Paper-Trail/tree/main/benchmark";
const texts = [
  [
    "Correction",
    "Korrektur",
    "BM25 returned a role for a transition manager. The reranker found the service desk contract, but the score gap was small enough to flag it for review.",
    "BM25 fand einen Auftrag für einen Transition Manager. Das Modell fand den richtigen Servicevertrag, markierte den Treffer aber wegen des geringen Punkteabstands zur Prüfung.",
  ],
  [
    "Regression",
    "Rückschritt",
    "The reranker replaced the correct award with a different travel plan. The review rule caught the uncertainty.",
    "Das Modell verdrängte den richtigen Zuschlag zugunsten eines anderen Verkehrsplans. Die Prüfregel erkannte die Unsicherheit.",
  ],
  [
    "Confident miss",
    "Übersehener Fehler",
    "Both methods found a different Apple contract. The score gap was large, so the wrong award passed the review rule.",
    "Beide Verfahren fanden einen anderen Apple-Vertrag. Der große Punkteabstand ließ den falschen Zuschlag ungeprüft passieren.",
  ],
  [
    "Agreement",
    "Übereinstimmung",
    "Both methods found the same heating upgrade. The official record confirms the award and its value.",
    "Beide Verfahren fanden dieselbe Heizungsmodernisierung. Der amtliche Datensatz bestätigt den Zuschlag und seinen Wert.",
  ],
];

export function contractsPanel(language) {
  const de = language === "de";
  const t = (en, german) => (de ? german : en);
  const count = (value) => value.toLocaleString(language);
  const percent = (value) =>
    value.toLocaleString(language, {
      style: "percent",
      minimumFractionDigits: 2,
    });
  const money = (gbp) =>
    Number(gbp).toLocaleString(de ? "de-DE" : "en-GB", {
      style: "currency",
      currency: "GBP",
      minimumFractionDigits: Number.isInteger(Number(gbp)) ? 0 : 2,
      maximumFractionDigits: 2,
    });
  const { bm25, reranked, triage, difference } = study;
  const corrected = count(difference.gained);
  const lost = count(difference.lost);
  const total = count(study.test);
  const pool = count(study.descriptions);
  const rate = percent(triage.test.precision);
  const accepted = count(triage.test.accepted);
  const flagged = count(triage.sent_to_review);
  const wrong = count(triage.test.accepted - triage.test.exact);
  function example(item, index) {
    const [en, ger, note, hint] = texts[index];
    const id = "award-" + index;
    const rows = ["bm25", "reranked", "expected"].map((key, i) => {
      const doc = item[key];
      const correct = doc.ocid === item.expected.ocid;
      const name = [
        t("BM25 result", "BM25-Treffer"),
        t("After reranking", "Nach Neusortierung"),
        t("Published award", "Erteilter Zuschlag"),
      ][i];
      return `<div class="award-row"><dt>${name}</dt><dd><strong>${money(doc.gbp)}</strong>${i < 2 ? `<span class="award-match" data-match="${correct}">${correct ? t("Match", "Richtig") : t("Miss", "Falsch")}</span>` : ""}</dd>
       <dd class="award-link"><a ${externalHref(record + doc.ocid)}><span class="sr">${name} · </span><span translate="no" lang="en">${escape(doc.title)}</span><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 13 13 3M4 3h9v9"/></svg></a></dd></div>`;
    });
    return `<input type="radio" class="sr" id="${id}" name="award-example" aria-describedby="${id}-explanation" ${index === 0 ? "checked" : ""}><label for="${id}">${t(en, ger)}</label>
   <div class="award-example" id="${id}-result"><p class="pt-kicker">${t("Search title", "Gesuchter Titel")}</p>
   <h3 translate="no" lang="en">${escape(item.title)}</h3><dl>${rows.join("")}</dl>
   <p class="award-note" id="${id}-explanation"><strong>${item.review ? t("Flagged for review.", "Zur Prüfung markiert.") : t("Accepted by the rule.", "Von der Regel akzeptiert.")}</strong> ${t(note, hint)}</p></div>`;
  }
  return `<section id="contracts" class="pt-engineering pt-contracts" aria-labelledby="contracts-title" translate="no">
 <div class="award-intro">
 <p class="pt-kicker">UK Contracts Finder · 2024</p>
 <h2 id="contracts-title">${t("Which award belongs to this tender?", "Welcher Zuschlag gehört zu dieser Ausschreibung?")}</h2>
 <p>${t(`I searched ${pool} public procurement descriptions using ${total} held-out English titles. Each first result had to match the official record ID, award value and source link.`, `Ich suchte mit ${total} zurückgehaltenen englischen Titeln in ${pool} öffentlichen Vergabetexten. Beim ersten Treffer mussten Kennung, Zuschlagswert und Quelle stimmen.`)}</p>
 <div class="award-score">
 <div><span>${t("BM25 baseline", "BM25 als Basis")}</span><strong>${percent(bm25.top1)}</strong></div>
 <div><span>${t("After reranking", "Nach Neusortierung")}</span><strong>${percent(reranked.top1)}</strong></div></div>
 <p>${t(`A gradient-boosted model reordered the top 20 candidates. It fixed ${corrected} misses and displaced ${lost} correct answers.`, `Ein Gradient-Boosting-Modell sortierte die ersten 20 Treffer neu. Es korrigierte ${corrected} Fehler und verdrängte ${lost} richtige Antworten.`)}</p>
 <details class="pt-inspect"><summary>${t("When should a person check the result?", "Wann ist eine manuelle Prüfung sinnvoll?")}</summary>
 <p>${t(`I set a minimum gap between the two highest scores using ${count(study.validation)} validation queries. On the test set, the rule flagged ${flagged} searches and accepted ${accepted}. Of those accepted, ${rate} were correct. That still left ${wrong} errors.`, `Anhand von ${count(study.validation)} Validierungsanfragen legte ich einen Mindestabstand zwischen den zwei besten Ergebnissen fest. Im Test markierte die Regel ${flagged} Anfragen und akzeptierte ${accepted}. Davon waren ${rate} richtig. Es blieben ${wrong} Fehler.`)}</p>
 <p>${t("I removed duplicate titles and descriptions that repeated the entire title. The test measures English record lookup. Delivery and payment require separate evidence.", "Ich schloss doppelte Titel und Beschreibungen mit vollständiger Titelwiederholung aus. Der Test misst die englische Datensatzsuche. Für Lieferung und Zahlung braucht es eigene Belege.")}</p></details>
 <div class="pt-eval-links"><a ${externalHref(method)}>${t("Reproduce the benchmark", "Benchmark nachvollziehen")}</a><a ${externalHref("https://data.open-contracting.org/en/publication/128")}>${t("Data source", "Datenquelle")}</a></div>
 <p class="award-credit">${t("Contains public sector information licensed under the", "Enthält Informationen des öffentlichen Sektors unter der")} <a ${externalHref("https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/")}>Open Government Licence v3.0</a>.</p>
 </div>
 <fieldset class="award-picker"><legend>${t("Inspect four test searches", "Vier Testfälle im Detail")}</legend>
 <p>${t("Select a saved search. Open a title beneath an amount to see the official record in JSON.", "Wählen Sie einen gespeicherten Testfall. Die Titel unter den Beträgen öffnen die amtlichen Datensätze im JSON-Format.")}</p>
 <div class="award-tabs">${examples.map(example).join("")}</div></fieldset>
 </section>`;
}
