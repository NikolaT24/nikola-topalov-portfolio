import type { EvidenceSource, CommercialLine } from "./model.ts";

export interface LineScope {
  orderId: string;
  lineId: string;
  sku: string;
  shipment: string;
}

export function inScope(row: EvidenceSource, scope: LineScope) {
  const { line } = row;
  return (
    row.orderId === scope.orderId &&
    line?.lineId === scope.lineId &&
    line.sku === scope.sku &&
    (line.shipment === undefined || line.shipment === scope.shipment)
  );
}

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;

function commercial(row: EvidenceSource): CommercialLine | undefined {
  const line = row.line;
  if (
    line?.type === "commercial" &&
    typeof line.currency === "string" &&
    /^[A-Z]{3}$/.test(line.currency) &&
    count(line.quantity) &&
    count(line.unitPriceMinor) &&
    count(line.totalMinor) &&
    line.totalMinor === line.quantity * line.unitPriceMinor
  )
    return line;
}

// A lone receipt is a cumulative final count. With numbered receipts each
// quantity is an increment, and only the last part can close the shipment.
function receive(rows: EvidenceSource[], bill: CommercialLine) {
  let received = 0;
  let previous = -Infinity;
  for (const [i, row] of rows.entries()) {
    const line = row.line;
    const at = Date.parse(row.at);
    const last = i === rows.length - 1;
    if (
      line?.type !== "receiving" ||
      line.shipment !== bill.shipment ||
      line.signed !== true ||
      line.closed !== last ||
      !Number.isFinite(at) ||
      at < previous ||
      ((rows.length > 1 || line.part !== undefined) && line.part !== i + 1) ||
      !count(line.quantity) ||
      !count(line.unreceivedBilledUnits)
    )
      return;
    previous = at;
    received += line.quantity;
    if (
      received > bill.quantity ||
      line.unreceivedBilledUnits !== (last ? bill.quantity - received : 0)
    )
      return;
  }
  return { received, missing: bill.quantity - received, at: previous };
}

function part(row: EvidenceSource) {
  return row.line?.type === "receiving" ? (row.line.part ?? 0) : 0;
}

function reconcileCredits(
  rows: EvidenceSource[],
  invoice: EvidenceSource,
  bill: CommercialLine,
) {
  let units = 0;
  for (const row of rows) {
    const line = commercial(row);
    if (
      !line ||
      line.invoiceId !== invoice.id ||
      line.shipment !== bill.shipment ||
      line.unitPriceMinor !== bill.unitPriceMinor ||
      line.currency !== bill.currency ||
      !line.quantity ||
      Date.parse(row.at) < Date.parse(invoice.at)
    )
      return;
    units += line.quantity;
    if (units > bill.quantity) return;
  }
  return units * bill.unitPriceMinor;
}

// Only document roles, never values, determine retrieval eligibility.
export function authorityKinds(intent: string): readonly string[] {
  switch (intent) {
    case "delivery":
      return ["Invoice", "Goods receipt"];
    case "variance":
      return ["Invoice", "Purchase order", "Credit note"];
    default:
      return [];
  }
}

/** Visible authorities may veto a claim even when their terms score zero.
 * Only retrieved rows may supply positive facts. Never pick the first match. */
export function reconcile(
  intent: string,
  visible: readonly EvidenceSource[],
  retrieved: ReadonlySet<string>,
  scope: LineScope,
) {
  if (intent !== "delivery" && intent !== "variance") return;
  // A malformed competing authority on this order cannot be silently
  // discarded as if it were proven to belong to a different line.
  const authorities = authorityKinds(intent);
  const candidates = visible.filter(
    (row) => row.orderId === scope.orderId && authorities.includes(row.kind),
  );
  if (
    candidates.some(
      ({ line }) =>
        !line ||
        ![line.lineId, line.sku].every(
          (v) => typeof v === "string" && v.trim(),
        ) ||
        (line.shipment !== undefined &&
          (typeof line.shipment !== "string" || !line.shipment.trim())),
    )
  )
    return;
  const relevant = candidates.filter((row) => inScope(row, scope));
  const all = (kind: string) => relevant.filter((r) => r.kind === kind);
  const invoices = all("Invoice");
  if (invoices.length !== 1) return;
  const [invoice] = invoices;
  const bill = commercial(invoice);
  if (!retrieved.has(invoice.id) || !bill || bill.shipment !== scope.shipment)
    return;

  if (intent === "delivery") {
    const receipts = all("Goods receipt").sort((a, b) => part(a) - part(b));
    if (!receipts.length || receipts.some((r) => !retrieved.has(r.id))) return;
    const result = receive(receipts, bill);
    if (!result) return;
    return {
      kind: "delivery" as const,
      bill,
      ...result,
      citations: [invoice.id, ...receipts.map((r) => r.id)],
    };
  }

  const orders = all("Purchase order");
  const credits = all("Credit note").sort((a, b) => (a.id < b.id ? -1 : 1));
  if (
    orders.length !== 1 ||
    !retrieved.has(orders[0].id) ||
    credits.some((r) => !retrieved.has(r.id))
  )
    return;
  const approved = commercial(orders[0]);
  if (
    !approved ||
    approved.currency !== bill.currency ||
    approved.unitPriceMinor !== bill.unitPriceMinor
  )
    return;
  const credit = reconcileCredits(credits, invoice, bill);
  if (credit === undefined) return;
  const net = bill.totalMinor - credit;
  return {
    kind: "variance" as const,
    bill,
    approved,
    credit,
    net,
    difference: net - approved.totalMinor,
    citations: [orders[0].id, invoice.id, ...credits.map((r) => r.id)],
  };
}

export type Finding = NonNullable<ReturnType<typeof reconcile>>;

function units(n: number) {
  return `${n} ${n === 1 ? "unit" : "units"}`;
}

export function describe(f: Finding) {
  if (f.kind === "delivery")
    return `Billed ${units(f.bill.quantity)}. Received ${units(f.received)}. Missing ${units(f.missing)}.`;

  // Keep the cents exact even close to Number.MAX_SAFE_INTEGER.
  const amount = (n: number) => {
    const digits = String(n).padStart(3, "0");
    return `${f.bill.currency} ${digits.slice(0, -2)}.${digits.slice(-2)}`;
  };
  const sign = f.difference < 0 ? "-" : f.difference > 0 ? "+" : "";
  return (
    `Order ${amount(f.approved.totalMinor)}. Invoice ${amount(f.bill.totalMinor)}. ` +
    `Credits ${amount(f.credit)}. Net ${amount(f.net)}. Difference ${sign}${amount(Math.abs(f.difference))}.`
  );
}
