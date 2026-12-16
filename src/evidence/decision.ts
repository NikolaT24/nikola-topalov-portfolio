import { evidenceSources } from "./model.ts";

export const decisionVerdicts = ["review", "hold", "consistent"] as const;
export type DecisionVerdict = (typeof decisionVerdicts)[number];
export const defaultDecisionMask = 7;

type Kind = "order" | "invoice" | "receipt" | "credit";
interface DecisionSource {
  readonly bit: 1 | 2 | 4 | 8;
  readonly id: string;
  readonly at: string;
  readonly kind: Kind;
  readonly quantity: number;
}

function dossierSource(id: string) {
  const source = evidenceSources.find((record) => record.id === id);
  if (!source?.line) throw new Error(`Missing dossier line for ${id}`);
  return { ...source, line: source.line };
}

function commercialSource(id: string) {
  const source = dossierSource(id);
  if (source.line.type !== "commercial" || source.line.currency !== "EUR")
    throw new Error(`Expected an EUR commercial line on ${id}`);
  return { ...source, line: source.line };
}

const order = commercialSource("PO-1042");
const invoice = commercialSource("INV-204");
const receipt = dossierSource("GR-118");
if (
  receipt.line.type !== "receiving" ||
  !receipt.line.signed ||
  !receipt.line.closed ||
  invoice.orderId !== order.id ||
  receipt.orderId !== order.id ||
  receipt.line.sku !== invoice.line.sku ||
  order.line.sku !== invoice.line.sku ||
  receipt.line.lineId !== invoice.line.lineId ||
  order.line.lineId !== invoice.line.lineId ||
  receipt.line.shipment !== invoice.line.shipment
)
  throw new Error(
    "The decision exhibit requires matched order, invoice and signed receiving lines.",
  );

// A separate, hypothetical document. It offsets two units on this invoice
// line and neither replaces the signed dock count nor alters the original PO.
const credit = {
  id: "CN-204-2",
  at: "2026-03-16T12:05:00Z",
  invoiceId: invoice.id,
  lineId: invoice.line.lineId,
  sku: invoice.line.sku,
  quantity: 2,
  unitPriceMinor: invoice.line.unitPriceMinor,
} as const;

export const decisionSources: readonly DecisionSource[] = Object.freeze(
  (
    [
      {
        bit: 1,
        kind: "order",
        id: order.id,
        at: order.at,
        quantity: order.line.quantity,
      },
      {
        bit: 2,
        kind: "invoice",
        id: invoice.id,
        at: invoice.at,
        quantity: invoice.line.quantity,
      },
      {
        bit: 4,
        kind: "receipt",
        id: receipt.id,
        at: receipt.at,
        quantity: receipt.line.quantity,
      },
      {
        bit: 8,
        kind: "credit",
        id: credit.id,
        at: credit.at,
        quantity: credit.quantity,
      },
    ] satisfies DecisionSource[]
  ).map((source) => Object.freeze(source)),
);

const stateCount = 1 << decisionSources.length;

function evaluateState(mask: number) {
  const visible = decisionSources.filter((source) => (source.bit & mask) !== 0);
  const missing = decisionSources.filter(
    (source) => source.kind !== "credit" && !(source.bit & mask),
  );
  const has = (kind: Kind) => visible.some((source) => source.kind === kind);
  const orderedUnits = has("order") ? order.line.quantity : null;
  const orderMinor = has("order") ? order.line.totalMinor : null;
  const billedUnits = has("invoice") ? invoice.line.quantity : null;
  const grossInvoiceMinor = has("invoice") ? invoice.line.totalMinor : null;
  const receivedUnits = has("receipt") ? receipt.line.quantity : null;
  const creditUnits = has("credit") ? credit.quantity : 0;
  const creditMinor = creditUnits * credit.unitPriceMinor;
  const netBilledUnits =
    billedUnits === null ? null : billedUnits - creditUnits;
  const netInvoiceMinor =
    grossInvoiceMinor === null ? null : grossInvoiceMinor - creditMinor;
  const overOrderMinor =
    netInvoiceMinor === null || orderMinor === null
      ? null
      : Math.max(0, netInvoiceMinor - orderMinor);
  const unreceivedMinor =
    netBilledUnits === null || receivedUnits === null
      ? null
      : Math.max(0, netBilledUnits - receivedUnits) *
        invoice.line.unitPriceMinor;
  const conflicts: ("order" | "receipt")[] = [];
  if (
    netBilledUnits !== null &&
    orderedUnits !== null &&
    (netBilledUnits !== orderedUnits || netInvoiceMinor !== orderMinor)
  )
    conflicts.push("order");
  if (
    netBilledUnits !== null &&
    receivedUnits !== null &&
    netBilledUnits !== receivedUnits
  )
    conflicts.push("receipt");
  // One proven discrepancy is sufficient for a hold. Full reconciliation
  // requires both independent comparators and says nothing about payment.
  const verdict: DecisionVerdict = conflicts.length
    ? "hold"
    : missing.length
      ? "review"
      : "consistent";
  const unitPriceMinor = has("invoice")
    ? invoice.line.unitPriceMinor
    : has("order")
      ? order.line.unitPriceMinor
      : has("credit")
        ? credit.unitPriceMinor
        : null;
  return {
    mask,
    verdict,
    citations: visible.map((s) => s.id),
    missing: missing.map((s) => s.id),
    conflicts,
    currency: "EUR" as const,
    orderedUnits,
    billedUnits,
    receivedUnits,
    creditUnits,
    netBilledUnits,
    unitPriceMinor,
    orderMinor,
    grossInvoiceMinor,
    creditMinor,
    netInvoiceMinor,
    overOrderMinor,
    unreceivedMinor,
  };
}

/** Each target is an evidence selection. Changes are additions/removals from the caller's selection. */
export interface DecisionChange {
  mask: number;
  added: string[];
  removed: string[];
}

export function analyzeDecision(mask: number) {
  if (!Number.isInteger(mask) || mask < 0 || mask >= stateCount)
    throw new RangeError("Expected an integer evidence mask from 0 to 15.");
  const outcomes = Array.from({ length: stateCount }, (_, m) =>
    evaluateState(m),
  );
  const current = outcomes[mask];
  const alternatives = decisionVerdicts
    .filter((v) => v !== current.verdict)
    .map((verdict) => {
      const changes: DecisionChange[] = [];
      let distance = Number.POSITIVE_INFINITY;
      for (const candidate of outcomes) {
        if (candidate.verdict !== verdict) continue;
        const flipped = decisionSources.filter(
          (s) => (s.bit & (mask ^ candidate.mask)) !== 0,
        );
        if (flipped.length > distance) continue;
        if (flipped.length < distance) {
          distance = flipped.length;
          changes.length = 0;
        }
        changes.push({
          mask: candidate.mask,
          added: flipped.filter((s) => s.bit & candidate.mask).map((s) => s.id),
          removed: flipped.filter((s) => s.bit & mask).map((s) => s.id),
        });
      }
      return { verdict, distance, changes };
    });
  return {
    ...current,
    states: outcomes.map((o) => o.verdict),
    alternatives,
    statesChecked: outcomes.length,
  };
}

export type DecisionAnalysis = ReturnType<typeof analyzeDecision>;
