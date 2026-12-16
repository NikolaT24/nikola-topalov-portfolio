import { wholeInput } from "../src/whole-input.ts";
export interface Order {
  id: string;
  sku: string;
  quantity: number;
  unitCents: number;
  currency: "EUR";
}
export interface Invoice {
  orderId: string;
  sku: string;
  quantity: number;
  unitCents: number;
  currency: string;
}
export const order: Readonly<Order> = Object.freeze({
  id: "PO-1042",
  sku: "OPT-30",
  quantity: 12,
  unitCents: 2450,
  currency: "EUR",
});
export interface Finding {
  field: string;
  expected: string | number;
  received: string | number;
}
export function reconcile(expected: Order, invoice: Invoice): Finding[] {
  const fields = ["sku", "quantity", "unitCents", "currency"] as const;
  return fields
    .filter((field) => expected[field] !== invoice[field])
    .map((field) => ({
      field,
      expected: expected[field],
      received: invoice[field],
    }));
}
function validInvoice(value: unknown): value is Invoice {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    ["sku", "currency", "orderId"].every(
      (k) =>
        typeof v[k] === "string" &&
        (v[k] as string).length <= 64 &&
        (v[k] as string).length > 0,
    ) &&
    ["quantity", "unitCents"].every(
      (k) =>
        typeof v[k] === "number" &&
        Number.isSafeInteger(v[k]) &&
        (v[k] as number) >= (k === "quantity" ? 1 : 0) &&
        (v[k] as number) <= 1000000,
    )
  );
}
function json(
  value: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return Response.json(value, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers,
    },
  });
}
async function smallBody(request: Request): Promise<string | null> {
  const limit = 8192;
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let length = 0,
    text = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) return text + decoder.decode();
      length += part.value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(part.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

/** Stateless same-origin HTTP API. Fixtures are fictional and requests never mutate the reference order. */
export async function api(request: Request): Promise<Response> {
  const response = await route(request);
  return request.method === "HEAD" ? new Response(null, response) : response;
}

async function route(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path === "/api/v1/orders" || path.startsWith("/api/v1/orders/")) {
    if (request.method !== "GET" && request.method !== "HEAD")
      return json({ error: "Use GET to read an order." }, 405, {
        Allow: "GET, HEAD",
      });
    const output =
      path === "/api/v1/orders"
        ? [order]
        : path === "/api/v1/orders/" + order.id
          ? order
          : null;
    return output ? json(output) : json({ error: "Order not found." }, 404);
  }
  if (path !== "/api/v1/reconcile")
    return json({ error: "Unknown endpoint." }, 404);
  if (request.method !== "POST")
    return json({ error: "Use POST to compare an invoice." }, 405, {
      Allow: "POST",
    });
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return json({ error: "Send an application/json body." }, 415);
  const body = await smallBody(request);
  if (body === null) return json({ error: "Body exceeds 8 KiB." }, 413);
  let invoice: unknown;
  try {
    // Validate the numeric token before binary64 rounding can conceal a
    // fractional quantity or price. Normal integer exponent notation is valid.
    invoice = JSON.parse(
      body,
      (key: string, value: unknown, context?: { source?: string }) => {
        if (
          (key === "quantity" || key === "unitCents") &&
          typeof value === "number" &&
          context?.source
        ) {
          return wholeInput(
            context.source,
            key === "quantity" ? 1 : 0,
            1000000,
          );
        }
        return value;
      },
    );
  } catch {
    return json({ error: "Invalid JSON." }, 400);
  }
  if (!validInvoice(invoice))
    return json(
      {
        error:
          "Expected orderId, sku, quantity, unitCents and currency. Quantity and price must be whole units.",
      },
      422,
    );
  if (invoice.orderId !== order.id)
    return json({ error: "Order not found.", orderId: invoice.orderId }, 404);
  const differences = reconcile(order, invoice);
  return json(
    { orderId: order.id, matched: !differences.length, differences },
    differences.length ? 409 : 200,
  );
}
