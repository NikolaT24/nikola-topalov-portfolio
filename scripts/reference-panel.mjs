import {
  countries,
  originalInvoice,
  referenceCases,
  references,
  resultKeys,
} from "../src/reference-check.ts";

// The portfolio and the standalone viewer render the same localized fragment.
const labels = {
  en: {
    topic: "E-invoicing · Peppol BIS Billing 3.0",
    title: "When is an order number enough?",
    intro:
      "Invoice INV-204 has a purchase order number. Change the supplier’s country from Germany to Austria and see why the buyer reference matters.",
    seller: "Supplier",
    buyer: "Buyer",
    reference: "Buyer reference · BT-10",
    order: "Order number · BT-13",
    DE: "Germany",
    AT: "Austria",
    omitted: "Missing",
    spaces: "Spaces only",
    accepted: "Reference check passed",
    flagged: "Reference check failed",
    pass: "Pass",
    fail: "Fail",
    outside: "Out of scope",
    noReference: "Both reference fields are missing.",
    orderFound: "The order number PO-1042 satisfies the general rule.",
    emptyElement:
      "The buyer reference element exists. This rule only checks for its presence.",
    referenceFound: "The buyer reference FIN-42 satisfies the general rule.",
    otherRoute:
      "This additional rule applies only when both parties are in Germany.",
    missing:
      "Both parties are in Germany. The buyer reference is required even with an order number.",
    blank:
      "The buyer reference contains only spaces. The German rule requires a value.",
    present:
      "FIN-42 supplies the buyer reference required for this German transaction.",
    summary: "What the general rule misses",
    findings:
      "In 3 of 24 synthetic invoices, R003 passes and DE-R-015 fails. All three are domestic German invoices. The Python script builds the UBL XML for every combination and checks both rules.",
    scope:
      "This example checks two reference rules only. A complete invoice requires further validation.",
    replay: "Replay",
    read: "Read the Python source",
    download: "Download Python script",
    reset: "Reset invoice",
    comparison: "Compare the three exceptions",
    noOrder: "No order number",
  },
  de: {
    topic: "E-Rechnung · Peppol BIS Billing 3.0",
    title: "Wann reicht die Bestellnummer aus?",
    intro:
      "Auf der Rechnung INV-204 steht eine Bestellnummer. Ändern Sie das Land des Lieferanten von Deutschland auf Österreich. Was bedeutet das für die Käuferreferenz?",
    seller: "Lieferant",
    buyer: "Käufer",
    reference: "Käuferreferenz · BT-10",
    order: "Bestellnummer · BT-13",
    DE: "Deutschland",
    AT: "Österreich",
    omitted: "Fehlt",
    spaces: "Nur Leerzeichen",
    accepted: "Referenzprüfung bestanden",
    flagged: "Referenzprüfung fehlgeschlagen",
    pass: "Erfüllt",
    fail: "Nicht erfüllt",
    outside: "Nicht anwendbar",
    noReference: "Beide Referenzfelder fehlen.",
    orderFound: "Die Bestellnummer PO-1042 erfüllt die allgemeine Regel.",
    emptyElement:
      "Das Element für die Käuferreferenz ist vorhanden. Diese Regel prüft nur, ob es existiert.",
    referenceFound: "Die Käuferreferenz FIN-42 erfüllt die allgemeine Regel.",
    otherRoute:
      "Die Zusatzregel gilt nur, wenn beide Parteien ihren Sitz in Deutschland haben.",
    missing:
      "Beide Parteien haben ihren Sitz in Deutschland. Die Käuferreferenz ist auch mit Bestellnummer Pflicht.",
    blank:
      "Die Käuferreferenz enthält nur Leerzeichen. Die deutsche Regel verlangt einen Wert.",
    present:
      "FIN-42 erfüllt die Vorgabe zur Käuferreferenz für diesen innerdeutschen Vorgang.",
    summary: "Was die allgemeine Regel übersieht",
    findings:
      "3 von 24 simulierten Rechnungen erfüllen R003, scheitern aber an DE-R-015. Alle drei betreffen innerdeutsche Geschäfte. Das Python-Skript erstellt für jede Kombination ein UBL-Dokument in XML und prüft beide Regeln.",
    scope:
      "Das Beispiel prüft nur zwei Referenzregeln. Für eine vollständige Rechnungsprüfung sind weitere Schritte erforderlich.",
    replay: "Anzeigen",
    read: "Python-Quelltext lesen",
    download: "Python-Skript herunterladen",
    reset: "Zurücksetzen",
    comparison: "Die drei Ausnahmen im Vergleich",
    noOrder: "Ohne Bestellnummer",
  },
};

const spec = "https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-peppol/";
const source = "/downloads/reference_check.py";

export function referencePanel(language) {
  const c = labels[language];
  const keys = resultKeys(originalInvoice);
  const referenceLabels = {
    missing: c.omitted,
    blank: c.spaces,
    present: "FIN-42",
  };
  function field(name, options) {
    return `<fieldset><legend>${c[name]}</legend><div class="ref-options">${options
      .map(
        ([value, label]) =>
          `<label><input type="radio" name="${name}" value="${value}" ${originalInvoice[name] === value ? "checked" : ""} disabled><span>${label}</span></label>`,
      )
      .join("")}</div></fieldset>`;
  }
  function reading(key, choices) {
    return choices
      .map(
        (choice) =>
          `<span data-ref-text="${key}" data-ref-value="${choice}"${choice === keys[key] ? "" : " hidden"}>${c[choice]}</span>`,
      )
      .join("");
  }
  function rule(id, outcome, reason, reasons) {
    return `<div class="ref-rule"><div><a href="${spec}${id}/" target="_blank" rel="noopener noreferrer">${id}</a><strong>${reading(outcome, ["pass", "fail", "outside"])}</strong></div><p>${reading(reason, reasons)}</p></div>`;
  }
  const countryOptions = countries.map((code) => [code, c[code]]);
  const exceptions = referenceCases.filter((row) => row.base && !row.passes);
  return `<section class="reference-check" id="reference-check" lang="${language}" translate="no" aria-labelledby="ref-title">
    <p class="ref-topic">${c.topic}</p>
    <h2 id="ref-title">${c.title}</h2>
    <p class="ref-intro">${c.intro}</p>
    <div class="ref-desk">
      <div class="ref-invoice" id="ref-invoice">
        <div class="ref-header"><strong>INV-204</strong><button type="button" data-ref-reset hidden>${c.reset}</button></div>
        <div class="ref-parties">${field("seller", countryOptions)}${field("buyer", countryOptions)}</div>
        ${field("order", [
          [true, "PO-1042"],
          [false, c.omitted],
        ])}
        ${field(
          "reference",
          references.map((value) => [value, referenceLabels[value]]),
        )}
      </div>
      <div class="ref-result" role="status" aria-atomic="true">
        <h3>${reading("verdict", ["accepted", "flagged"])}</h3>
        ${rule("PEPPOL-EN16931-R003", "general", "baseReason", ["orderFound", "referenceFound", "emptyElement", "noReference"])}
        ${rule("DE-R-015", "local", "localReason", ["otherRoute", ...references])}
      </div>
    </div>
    <details class="ref-exceptions"><summary>${c.summary}</summary>
      <p>${c.findings}</p>
      <ul aria-label="${c.comparison}">${exceptions.map((row) => `<li><span>BT-10 · ${referenceLabels[row.reference]}</span><span>${row.order ? "PO-1042" : c.noOrder}</span><button type="button" hidden data-ref-example="${referenceCases.indexOf(row)}" aria-label="${c.replay} · ${referenceLabels[row.reference]} · ${row.order ? "PO-1042" : c.noOrder}">${c.replay}</button></li>`).join("")}</ul>
    </details>
    <div class="ref-footer"><p>${c.scope}</p><div><a href="${source}?view=inline">${c.read}</a><a href="${source}" download>${c.download}</a></div></div>
  </section>`;
}
