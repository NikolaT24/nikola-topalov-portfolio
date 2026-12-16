const en = {
  title: "Anatomy of a decision",
  link: "Try the decision experiment",
  intro:
    "The buyer is holding an invoice. Change the evidence in the file and see what would justify a different finding.",
  records: "Evidence on file",
  document: [
    "Purchase order",
    "Supplier invoice",
    "Signed goods receipt",
    "Hypothetical credit note",
  ],
  source: [
    "12 units authorized",
    "14 units billed",
    "12 units received",
    "Credit for 2 units",
  ],
  balance: "Unmatched invoice amount",
  unknown: "Undetermined",
  states: {
    review: "Evidence incomplete",
    hold: "Discrepancy confirmed",
    consistent: "Records reconciled",
  },
  review:
    "The available records cannot establish a three-way match. A buyer needs the missing evidence.",
  consistent:
    "The credit reduces the invoice to 12 units. The order, the signed receipt and the net invoice now agree. Payment still requires authorization.",
  both: "The supplier billed two more units than the buyer ordered and the warehouse received.",
  order:
    "The supplier billed two more units than the purchase order authorizes.",
  receipt: "The supplier billed two more units than the warehouse signed for.",
  basis: "Evidence used",
  missing: "Records needed",
  next: "What would change the finding?",
  shortest:
    "Each option changes the fewest records needed to reach that finding.",
  add: "Include",
  remove: "Withhold",
  map: "Explore all 16 combinations",
  mapDesc:
    "Each square is a possible file. A 1 includes a record and a 0 withholds it. Select a neighboring square in the same row or column to change just one record.",
  commercial: "Order / invoice",
  physical: "Receipt / credit",
  format: "Display format",
  formatHint: "Amounts stay in euros.",
  scope:
    "A deterministic investigation using fictional records. The credit note is an alternate ending to the original case.",
  inspect: "Read the decision logic",
  busy: "Checking the evidence…",
  error:
    "The evidence request failed. The last completed finding is still shown.",
  retry: "Try again",
  noSources: "No records selected",
  signs: { review: "?", hold: "≠", consistent: "=" },
};
const de: typeof en = {
  title: "Anatomie einer Entscheidung",
  link: "Entscheidung nachvollziehen",
  intro:
    "Der Einkauf hält eine Rechnung zurück. Wählen Sie aus, welche Belege vorliegen, und prüfen Sie, wann sich das Ergebnis ändert.",
  records: "Belegauswahl",
  document: [
    "Bestellung",
    "Lieferantenrechnung",
    "Unterzeichneter Wareneingangsbeleg",
    "Hypothetische Gutschrift",
  ],
  source: [
    "12 Stück bestellt",
    "14 Stück berechnet",
    "12 Stück eingegangen",
    "Gutschrift für 2 Stück",
  ],
  balance: "Rechnungsdifferenz",
  unknown: "Nicht bestimmbar",
  states: {
    review: "Belege unvollständig",
    hold: "Abweichung bestätigt",
    consistent: "Belege stimmen überein",
  },
  review:
    "Für den Abgleich von Bestellung, Wareneingang und Rechnung fehlen Belege. Der Einkauf muss sie anfordern.",
  consistent:
    "Nach Abzug der Gutschrift sind zwölf Stück in Rechnung gestellt. Dieselbe Menge wurde bestellt und geliefert. Die Zahlung muss gesondert freigegeben werden.",
  both: "Bestellt und geliefert wurden zwölf Stück. Der Lieferant hat zwei Stück mehr berechnet.",
  order: "Die berechnete Menge liegt zwei Stück über der Bestellmenge.",
  receipt:
    "Der Lieferant hat zwei Stück mehr berechnet, als das Lager quittiert hat.",
  basis: "Berücksichtigte Belege",
  missing: "Fehlende Belege",
  next: "Was würde das Ergebnis ändern?",
  shortest:
    "Jede Variante zeigt den kürzesten Weg von der aktuellen Belegauswahl zum jeweiligen Ergebnis.",
  add: "Einbeziehen",
  remove: "Ausblenden",
  map: "Alle 16 Kombinationen untersuchen",
  mapDesc:
    "Jedes Feld steht für eine Belegkombination. Eine 1 bedeutet, dass der Beleg vorliegt, eine 0, dass er fehlt. In waagerecht oder senkrecht benachbarten Feldern ändert sich genau ein Beleg.",
  commercial: "Bestellung / Rechnung",
  physical: "Wareneingang / Gutschrift",
  format: "Anzeigeformat",
  formatHint: "Die Währung bleibt Euro.",
  scope:
    "Regelbasierte Prüfung mit fiktiven Belegen. Die Gutschrift zeigt einen alternativen Ausgang für den ursprünglichen Fall.",
  inspect: "Entscheidungslogik im Quellcode",
  busy: "Belege werden geprüft …",
  error:
    "Die Belege konnten nicht abgerufen werden. Das zuletzt ermittelte Ergebnis bleibt sichtbar.",
  retry: "Erneut versuchen",
  noSources: "Keine Belege ausgewählt",
  signs: en.signs,
};
export const decisionCopy = { en, de };
export type DecisionLanguage = keyof typeof decisionCopy;
export const formats = {
  "en-GB": "English (UK)",
  "de-DE": "Deutsch",
};
export function decisionLanguage(language: string): DecisionLanguage {
  return language === "de" ? language : "en";
}
