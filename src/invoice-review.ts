import type { Finding, Invoice, Order } from "../server/workbench.ts";

const euro = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
});

export const money = (cents: number): string => euro.format(cents / 100);

export function unitPriceCents(input: string): number | undefined {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return undefined;
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= 1_000_000 ? cents : undefined;
}

export function invoiceFor(order: Order): Invoice {
  return {
    orderId: order.id,
    sku: order.sku,
    quantity: order.quantity,
    unitCents: order.unitCents,
    currency: order.currency,
  };
}

export function reviewSummary(
  order: Order,
  invoice: Invoice,
  findings: readonly Finding[],
) {
  const sameCurrency = invoice.currency === order.currency;
  let headline = "Invoice matches the order";
  let next = "The buyer can continue their usual invoice approval process.";
  let lines = ["Item, quantity, unit price and currency all agree."];
  if (findings.length) {
    headline = "Order and invoice use different currencies";
    if (sameCurrency) {
      const difference =
        invoice.quantity * invoice.unitCents - order.quantity * order.unitCents;
      headline =
        difference === 0
          ? "Equal totals, different terms"
          : money(Math.abs(difference)) +
            (difference > 0 ? " above order" : " below order");
    }
    const labels: Record<string, string> = {
      sku: "Item",
      quantity: "Quantity",
      unitCents: "Unit price",
      currency: "Currency",
    };
    lines = findings.map(({ field, expected, received }) => {
      const format = (value: string | number, currency: string) => {
        if (field !== "unitCents" || typeof value !== "number")
          return String(value);
        return currency === "EUR"
          ? money(value)
          : `${(value / 100).toFixed(2)} ${currency}`;
      };
      return (
        (labels[field] ?? field) +
        " is " +
        format(expected, order.currency) +
        " on the order and " +
        format(received, invoice.currency) +
        " on the invoice."
      );
    });
    const quantity = findings.some((finding) => finding.field === "quantity");
    const price = findings.some((finding) => finding.field === "unitCents");
    if (!sameCurrency)
      next = "Confirm the invoicing currency before comparing line totals.";
    else if (quantity && price)
      next =
        "Confirm the delivered quantity and agreed unit price with the buyer.";
    else if (quantity)
      next =
        "Confirm the delivered quantity with the buyer before changing the invoice.";
    else if (price)
      next =
        "Check the agreed unit price with purchasing before changing the invoice.";
    else next = "Verify the listed differences against the purchase order.";
  }
  const note = [
    order.id + " · " + order.sku,
    headline,
    ...lines,
    next,
    "",
    "POST /api/v1/reconcile",
    JSON.stringify(invoice),
  ].join("\n");
  return { headline, lines, next, note };
}

export function confirmedFindings(
  data: unknown,
  orderId: string,
  status: number,
  submitted?: { order: Order; invoice: Invoice },
): Finding[] {
  if (typeof data === "object" && data !== null) {
    const result = data as Record<string, unknown>;
    const differences: unknown = result.differences;
    if (
      result.orderId === orderId &&
      Array.isArray(differences) &&
      differences.every(
        (item) =>
          item &&
          typeof item.field === "string" &&
          ["string", "number"].includes(typeof item.expected) &&
          ["string", "number"].includes(typeof item.received),
      ) &&
      ((status === 200 && result.matched === true && !differences.length) ||
        (status === 409 && result.matched === false && differences.length > 0))
    ) {
      if (submitted) {
        const { order, invoice } = submitted;
        const expected = (
          ["quantity", "sku", "unitCents", "currency"] as const
        ).filter((field) => order[field] !== invoice[field]);
        if (
          order.id !== orderId ||
          invoice.orderId !== orderId ||
          expected.length !== differences.length ||
          expected.some(
            (field) =>
              !differences.some(
                (item) =>
                  item.field === field &&
                  item.expected === order[field] &&
                  item.received === invoice[field],
              ),
          )
        )
          throw new Error("Response does not describe the submitted invoice");
      }
      return differences as Finding[];
    }
  }
  throw new Error("Unrecognized reconciliation response");
}
