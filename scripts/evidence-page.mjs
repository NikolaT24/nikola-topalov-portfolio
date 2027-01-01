import results from "../invoice-benchmark/summary.json" with { type: "json" };
import { contractsPanel } from "./contracts.mjs";
import { comparison } from "./comparison.mjs";
import { decisionPanel, decisionHeaderLink } from "./decision-panel.mjs";
import { referencePanel } from "./reference-panel.mjs";
import { escape, page, externalHref } from "./layout.mjs";
import { github } from "../src/catalog.ts";
import { icon } from "./icons.mjs";
import { projectNavigation } from "./project-navigation.mjs";
import {
  evidenceCutoffs,
  evidencePresets,
  evidenceSources,
  runEvidence,
} from "../src/evidence/model.ts";
import { evaluateEvidence } from "../src/evidence/evaluation.ts";

const title = "Paper Trail — Procurement search and invoice evidence";
const description =
  "Compare two search methods on 7,665 UK tender titles and test a bilingual invoice investigator on a fictional delivery dispute.";
const receipt = "GR-118";
const filename = "/downloads/paper-trail.zip";

function invoiceResults(language) {
  const de = language === "de";
  const fresh = results.filter((r) => r.dataset === "fresh");
  const rows = ["keyword", "hybrid"].map((mode) => {
    const pair = fresh.filter((r) => r.mode === mode);
    const before = pair.find((r) => r.policy === "score");
    const after = pair.find((r) => r.policy === "scoped");
    const title =
      mode === "keyword" ? (de ? "Stichwort" : "Keyword") : "Hybrid";
    return `<tr><th scope="row">${title}</th>
      <td>${before.exact}/${before.total}</td>
      <td><strong>${after.exact}/${after.total}</strong></td>
      <td>${after.correctAbstentions}/${after.unanswerable}</td></tr>`;
  });
  const hybrid = fresh.find(
    (r) => r.mode === "hybrid" && r.policy === "scoped",
  );
  return `<section class="pt-engineering" id="invoice-results" translate="no" lang="${language}" aria-labelledby="invoice-results-title">
    <div><p class="pt-kicker">${de ? "Rechnungsprüfung" : "Invoice retrieval"}</p>
      <h2 id="invoice-results-title">${de ? "Wenn Nachrichten die Belege verdrängen" : "When messages outrank the evidence"}</h2>
      <p>${
        de
          ? "Bei PO-933 belegten drei Nachrichten die ersten drei Plätze. Für die Bestellung und die Rechnung blieb nur ein Platz. Jetzt bekommen passende Belege bei Bedarf Vorrang. So lässt sich die Differenz von 18,60 € mit beiden Dokumenten belegen."
          : "For PO-933, three messages took the first three places. That left one slot for two documents. I kept the four-slot limit and gave matching records priority when they would otherwise drop out. Both the order and the invoice now support the €18.60 difference."
      }</p>
    </div>
    <div class="pt-spec">
      <table><caption>${de ? `${hybrid.total} neue fiktive Bestellungen` : `${hybrid.total} new synthetic orders`}</caption>
      <thead><tr><th scope="col">${de ? "Suche" : "Search"}</th><th scope="col">${de ? "Vorher" : "Before"}</th><th scope="col">${de ? "Nachher" : "After"}</th><th scope="col">${de ? "Zu Recht offen" : "Correct abstentions"}</th></tr></thead>
      <tbody>${rows.join("")}</tbody></table>
      <p>${
        de
          ? `Die Hybridsuche beantwortete ${hybrid.correctSupported} von ${hybrid.answerable} belegbaren Fragen mit den richtigen Quellen. Für die verbleibende Frage waren fünf Belege nötig. Alle ${hybrid.unanswerable} unbelegbaren Fragen blieben offen.`
          : `Of ${hybrid.answerable} questions the records could resolve, hybrid search got ${hybrid.correctSupported} right with exact citations. The other needed five records. It made no claims on the ${hybrid.unanswerable} questions with insufficient evidence.`
      }</p>
      <div class="pt-eval-links"><a href="/source/invoice-results.json">${de ? "Messwerte als JSON" : "Measured results (JSON)"}</a>
        <a ${externalHref(github + "/Paper-Trail/tree/main/invoice-benchmark")}>${de ? "Testfälle und Auswertung" : "Cases and scoring"}</a></div>
    </div></section>`;
}

function citationCheck() {
  const passages = ["INV-204", "GR-118", "GR-117"].map((id) => {
    const { text } = evidenceSources.find((record) => record.id === id);
    return { id, text };
  });
  return `<div class="pt-check">
    <h3>Would you trust this citation?</h3>
    <p>These sample model replies all cite invoice INV-204. Change the second citation to test the same TypeScript check the local model client runs.</p>
    <div class="pt-samples" role="group" aria-label="Sample receipt citation" hidden>
      <button type="button" data-sample="exact" aria-pressed="true">Original</button>
      <button type="button" data-sample="other" aria-pressed="false">Other order</button>
      <button type="button" data-sample="altered" aria-pressed="false">Altered quantity</button>
    </div>
    <blockquote lang="en" translate="no"><strong id="pt-check-id">GR-118</strong><span id="pt-check-quote">${escape(passages[1].text)}</span></blockquote>
    <p id="pt-check-status" role="status" data-verified="true">Verified. Both records belong to PO-1042 and both quotations match.</p>
    <div class="pt-eval-links"><a href="/source/citation-check.ts">Read the citation check</a><a href="/source/investigate.mjs">Read the tool workflow</a></div>
    <script type="application/json" id="pt-check-documents">${JSON.stringify(passages).replaceAll("<", "\\u003c")}</script>
  </div>`;
}

function clock(at) {
  return at.slice(11, 16);
}

function ledger(result, format, cutoff, omit) {
  const best = result.ranked.find((hit) => result.citations.includes(hit.id));
  return [...evidenceSources]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((source) => {
      const rank = result.ranked.findIndex((row) => row.id === source.id);
      const cited = result.citations.includes(source.id);
      const time = clock(source.at);
      const reason =
        source.at > cutoff
          ? "Outside cutoff"
          : source.id === omit
            ? "Withheld"
            : "";
      return `<li data-source="${escape(source.id)}" data-at="${escape(source.at)}"${cited ? " data-cited" : ""}>
      <time class="pt-stamp" datetime="${escape(source.at)}">${time}</time>
      <details class="pt-record" id="source-${escape(source.id)}"${reason ? " hidden" : source.id === best?.id ? " open" : ""}>
        <summary><span class="pt-record-id" translate="no">${escape(source.id)}</span><strong lang="en" translate="no">${escape(source.title)}</strong><span class="pt-record-state" data-record-state>${cited ? "Cited" : rank > -1 ? "Retrieved" : "In file"}</span></summary>
        <div class="pt-record-read"><p lang="en" translate="no">${escape(source.text)}</p><p class="pt-rankline"${rank === -1 ? " hidden" : ""}><span>Retrieval score</span> <span data-signal="score">${rank === -1 ? "" : format(result.ranked[rank].score)}</span><span>Lexical signal</span><span data-signal="lexical">${rank === -1 ? "" : format(result.ranked[rank].lexical)}</span><span>Vector similarity</span><span data-signal="semantic">${rank === -1 ? "" : format(result.ranked[rank].semantic)}</span></p></div>
      </details>
      <div class="pt-unavailable"${reason ? "" : " hidden"}><span class="pt-record-id" translate="no">${escape(source.id)}</span><span data-source-reason>${reason}</span></div>
    </li>`;
    })
    .join("");
}

const citationLinks = (ids) =>
  ids
    .map(
      (id) =>
        `<a href="#source-${escape(id)}" translate="no">${escape(id)}</a>`,
    )
    .join("");

function evaluationRows(report) {
  return ["keyword", "hybrid"]
    .map((key, i) => {
      const row = report.modes[key];
      return `<tr><th scope="row">${i === 0 ? "Keyword" : "Hybrid"}</th><td>${row.passed} / ${row.total}</td><td>${row.recallAtK.found} / ${row.recallAtK.expected}</td></tr>`;
    })
    .join("");
}

export function investigation(
  language,
  preset = evidencePresets[0],
  stage = "after",
  mode = "hybrid",
  queryLanguage = language,
  withheld = false,
) {
  const format = new Intl.NumberFormat(language, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format;
  const cutoff = evidenceCutoffs[stage];
  const request = {
    query: queryLanguage === "de" ? preset.de : preset.query,
    mode,
    stage,
    ...(withheld && stage === "after" ? { omit: receipt } : {}),
  };
  const result = runEvidence(request);
  return {
    clock: `<div class="pt-cutoff">
            <div class="pt-fileline"><span>Fictional procurement file</span><strong translate="no">PO-1042</strong></div>
            <fieldset class="pt-clock js-only" data-switch hidden><legend>Set the evidence cutoff</legend>
              <div class="pt-stops">
                <label><input form="pt-query" type="radio" name="stage" value="before" data-at="${evidenceCutoffs.before}"${stage === "before" ? " checked" : ""}><span><time>10:00</time><small>Before receipt</small></span></label>
                <label><input form="pt-query" type="radio" name="stage" value="after" data-at="${evidenceCutoffs.after}"${stage === "after" ? " checked" : ""}><span><time>11:15</time><small>After receipt</small></span></label>
              </div>
            </fieldset>
            <p class="pt-static-cutoff"><span>Evidence cutoff</span> <strong>${clock(cutoff)} UTC</strong></p>
            <p class="pt-date"><time datetime="2026-03-16">2026-03-16</time> <span>UTC</span></p>
          </div>`,
    workspace: `<section id="demo" tabindex="-1" class="pt-workspace" aria-label="Interactive investigation">
        <div class="pt-decision">
          <div id="pt-verdict" class="pt-verdict" data-status="${result.status}">
            <p class="pt-pending" aria-hidden="true">Checking the records…</p>
            <div class="pt-verdict-meta"><h2>Case finding</h2><span id="pt-status">${result.status === "supported" ? "Supported" : "Insufficient evidence"}</span></div>
            <div class="pt-context"><time id="pt-time" translate="no" datetime="${cutoff}">${clock(cutoff)} UTC</time><span id="pt-method">${mode === "hybrid" ? "Hybrid" : "Keyword"}</span><span id="pt-omitted"${request.omit ? "" : " hidden"}>Signed receipt withheld</span></div>
            <p class="pt-current" id="pt-current" translate="no" lang="${queryLanguage}">${escape(request.query).replace(/\d+ €/, '<span class="pt-amount">$&</span>')}</p>
            <p id="pt-answer">${escape(result.answer)}</p>
            <div class="pt-basis" id="pt-basis"${result.citations.length ? "" : " hidden"}><span>Cited records</span><div id="pt-citations">${citationLinks(result.citations)}</div></div>
          </div>
          <form id="pt-query" class="pt-form js-only" hidden>
            <label for="pt-input">Investigate another question</label>
            <div class="pt-queryline"><input id="pt-input" name="query" type="text" required maxlength="300" value="${escape(request.query)}" autocomplete="off"><button type="submit">Run query</button></div>
            <div class="pt-presets" aria-label="Example questions">${evidencePresets.map((p, i) => `<button type="button" data-preset="${escape(p.id)}" data-en="${escape(p.query)}" data-de="${escape(p.de)}">${["Delivery", "Invoice variance", "Payment"][i]}</button>`).join("")}</div>
            <div class="pt-method"><fieldset data-switch><legend>Retrieval method</legend><div class="pt-modes"><label><input type="radio" name="mode" value="keyword"${mode === "keyword" ? " checked" : ""}><span>Keyword</span></label><label><input type="radio" name="mode" value="hybrid"${mode === "hybrid" ? " checked" : ""}><span>Hybrid</span></label></div></fieldset>
            <label class="pt-withhold"><input type="checkbox" name="omit" value="${receipt}"${stage === "before" ? " disabled" : request.omit ? " checked" : ""}><span>Withhold the signed receipt</span></label></div>
            <p id="pt-message" role="status" aria-live="polite"></p>
          </form>
          <a class="pt-compare-link" href="#translation">Compare languages</a>
          <section class="pt-top" aria-labelledby="pt-top-title"><h3 id="pt-top-title">Top three matches</h3>
            <ol id="pt-top-list">${result.ranked
              .slice(0, 3)
              .map(
                (hit) =>
                  `<li><a href="#source-${escape(hit.id)}" translate="no">${escape(hit.id)}</a><span>${format(hit.score)}</span></li>`,
              )
              .join("")}</ol>
            <p id="pt-no-matches"${result.ranked.length ? " hidden" : ""}>No matching records.</p>
          </section>
          <details class="pt-inspect" id="prompt"><summary>Inspect the model prompt</summary><p>The public answer uses deterministic evidence rules. The downloadable runner can send this prompt to a compatible language model.</p><pre id="pt-prompt" lang="en" translate="no">${escape(result.prompt)}</pre></details>
        </div>
        <div class="pt-history"><header><h2>Evidence ledger</h2><span><strong id="pt-count">${evidenceSources.filter((row) => row.at <= cutoff && row.id !== request.omit).length}</strong> <span>available records</span></span></header>
          <p>Open a record to read the original English excerpt. Times are UTC.</p><ol>${ledger(result, format, cutoff, request.omit)}</ol>
        </div>
      </section>`,
    trace: `<pre id="pt-http" translate="no">${escape("POST /api/v1/evidence/retrieve\nContent-Type: application/json\n\n" + JSON.stringify(request, null, 2))}</pre>`,
  };
}

export function evidencePage(language = "en") {
  const view = investigation(language);
  const evaluation = evaluateEvidence();
  return page({
    title,
    description,
    path: "/work/paper-trail/",
    shareImage: "/media/paper-trail-share.png",
    shareAlt:
      "Paper Trail by Nikola Topalov. Fourteen units billed, twelve received.",
    active: "Work",
    type: "article",
    entry: "entries/evidence",
    styles: ["evidence", "decision", "reference", "contracts"],
    body: `
  <main id="main" class="paper-trail">
    <header class="pt-head">
      <div class="pt-width">
        <div class="pt-links"><a class="pt-back" href="/#work">Selected work</a><a class="pt-repository" ${externalHref(github + "/Paper-Trail")}>${icon("github")}Paper Trail on GitHub</a></div>
        <div class="pt-head-grid">
          <div class="pt-title"><p class="pt-kicker">Invoice investigation · TypeScript, SQLite &amp; Python</p><h1 lang="en" translate="no">Paper <em>Trail</em></h1>
          <p class="pt-intro">The invoice bills 14 units. A signed receipt lists 14, too, but it belongs to a different order. I built Paper Trail to check how many units actually arrived.</p>
          <p class="pt-outcome" translate="no">${language === "de" ? 'Für einen zweiten Test habe ich 18.760 britische Vergabetexte indexiert. Bei 7.665 Suchanfragen lieferte mein Modell 107 zusätzliche richtige Ersttreffer. <a href="#contracts">Die Treffer und Fehler prüfen</a>' : 'In a separate test I indexed 18,760 UK procurement descriptions. Across 7,665 searches, my model returned 107 more correct first results than BM25. <a href="#contracts">Inspect the matches and mistakes</a>'}</p>
          <div class="pt-jumps"><a class="decision-jump" href="#invoice-results" translate="no">${language === "de" ? "Neue Bestellungen" : "New order results"}</a><a class="decision-jump" href="#translation">Compare languages</a>${decisionHeaderLink(language)}<a class="decision-jump" href="#reference-check">Test two e-invoicing rules</a><a class="decision-jump" href="#citation-check">Test a model citation</a><a class="decision-jump" href="#pt-eval-title">See test results</a></div></div>
          <!--pt-clock-->${view.clock}<!--/pt-clock-->
        </div>
      </div>
    </header>
    <div class="pt-width">
      <!--pt-workspace-->${view.workspace}<!--/pt-workspace-->
      ${invoiceResults(language)}
      ${contractsPanel(language)}
      <!--pt-comparison-->${comparison()}<!--/pt-comparison-->
      <!--decision-start-->${decisionPanel(language)}<!--decision-end-->
      ${referencePanel(language)}
      <section class="pt-engineering" id="citation-check" aria-labelledby="pt-engineering-title">
        <div class="pt-spec"><p class="pt-kicker">Tool calling · RAG</p><h2 id="pt-engineering-title">How an answer earns its citations</h2>
          <p>In the downloadable prototype, a language model can request one read-only search. My client fixes the question and filters, checks the evidence and rejects altered quotes. If the receipt is missing, the delivery check stops before sending any passages to the model.</p>
          <p class="pt-local">The local runner stores document vectors in SQLite and searches them by exact cosine similarity.</p><details class="pt-inspect"><summary>Inspect the REST request</summary><p>These are the inputs for the last completed run.</p><!--pt-trace-->${view.trace}<!--/pt-trace--></details>
          <div class="pt-source-links"><a class="pt-source" href="${filename}" download>Download the project and tests</a><a href="/source/paper-trail.md">Read the project README</a><a href="/files/#paper-trail">View project files</a></div>
        </div>
        ${citationCheck()}
      </section>
      <section class="pt-engineering pt-eval" aria-labelledby="pt-eval-title"><div><p class="pt-kicker">Evaluation</p><h2 id="pt-eval-title">Test the decision and the retrieval</h2><p>Keyword search weights word matches with TF-IDF. Hybrid search also measures similarity between concepts. Each test checks the answer, evidence status and citations against an answer key. The last column counts expected sources in the top three results.</p></div>
        <div class="pt-spec"><table><caption>Results on the synthetic case file</caption><thead><tr><th scope="col">Method</th><th scope="col">Decisions passed</th><th scope="col">Evidence in top three</th></tr></thead><tbody>${evaluationRows(evaluation)}</tbody></table>
        <div class="pt-eval-links"><a href="/api/v1/evidence/evaluation">Read evaluation JSON</a><a href="/source/paper-trail-ci.yml">Inspect the CI workflow</a></div></div></section>
      ${projectNavigation("paper-trail")}
    </div>
  </main>`,
  });
}
