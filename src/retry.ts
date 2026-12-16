/** A fictional purchasing endpoint. Quantity is its only request-body field. */
export const retryFixture = Object.freeze({
  key: "PO-7F2",
  originalQuantity: 12,
  changedQuantity: 18,
});

export type RetryFault = "before" | "after";
export type RetryPayload = "same" | "changed";
export type RetryScenario = Readonly<{
  fault: RetryFault;
  payload: RetryPayload;
}>;
export type RetryPolicy = "plain" | "keyed";
export type RetryOrder = Readonly<{ id: string; quantity: number }>;
export type OrderRequest = Readonly<{ key: string; quantity: number }>;
type Receipt = Readonly<{ key: string; order: RetryOrder }>;
export type OrderLedger = Readonly<{
  orders: readonly RetryOrder[];
  receipts: readonly Receipt[];
}>;

export const emptyLedger: OrderLedger = Object.freeze({
  orders: Object.freeze([]),
  receipts: Object.freeze([]),
});

type OrderDecision = Readonly<{
  ledger: OrderLedger;
  outcome: "inserted" | "reused" | "rejected" | "aborted";
  order: RetryOrder | null;
}>;

/**
 * One serial transaction. The new ledger publishes the order and its stored
 * receipt together. A pre-commit interruption discards all pending effects.
 */
export function submitOrder(
  ledger: OrderLedger,
  policy: RetryPolicy,
  request: OrderRequest,
  stopBeforeCommit = false,
): OrderDecision {
  if (policy !== "plain" && policy !== "keyed")
    throw new RangeError("Unknown order policy.");
  if (
    !request.key.trim() ||
    !Number.isSafeInteger(request.quantity) ||
    request.quantity <= 0
  )
    throw new RangeError("Supply a key and a positive integer quantity.");
  if (stopBeforeCommit) return { ledger, outcome: "aborted", order: null };

  const receipt =
    policy === "keyed"
      ? ledger.receipts.find((saved) => saved.key === request.key)
      : undefined;
  if (receipt) {
    if (receipt.order.quantity !== request.quantity)
      return { ledger, outcome: "rejected", order: null };
    return { ledger, outcome: "reused", order: receipt.order };
  }

  const order = Object.freeze({
    id: `PO-${1001 + ledger.orders.length}`,
    quantity: request.quantity,
  });
  const receipts =
    policy === "keyed"
      ? Object.freeze([
          ...ledger.receipts,
          Object.freeze({ key: request.key, order }),
        ])
      : ledger.receipts;
  const committed = Object.freeze({
    orders: Object.freeze([...ledger.orders, order]),
    receipts,
  });
  return { ledger: committed, outcome: "inserted", order };
}

export type ClientStatus =
  "waiting" | "timeout" | "created" | "replayed" | "conflict";
export type WriteEvent = "none" | OrderDecision["outcome"];
export type RetryLane = Readonly<{
  orders: readonly RetryOrder[];
  totalUnits: number;
  keyCount: number;
  /** All requests in the replay refer to one purchasing intent. */
  atMostOne: boolean;
  write: WriteEvent;
  client: ClientStatus;
  orderId: string | null;
  httpStatus: 201 | 409 | null;
}>;
const phases = ["submit", "boundary", "timeout", "retry", "result"] as const;
export type RetryFrame = Readonly<{
  phase: (typeof phases)[number];
  quantity: number;
  plain: RetryLane;
  keyed: RetryLane;
}>;

function snapshot(
  ledger: OrderLedger,
  write: WriteEvent,
  client: ClientStatus,
  acknowledged: RetryOrder | null = null,
): RetryLane {
  return Object.freeze({
    orders: ledger.orders,
    totalUnits: ledger.orders.reduce((sum, order) => sum + order.quantity, 0),
    keyCount: ledger.receipts.length,
    atMostOne: ledger.orders.length <= 1,
    write,
    client,
    orderId: acknowledged?.id ?? null,
    httpStatus: acknowledged ? 201 : client === "conflict" ? 409 : null,
  });
}

function trace(policy: RetryPolicy, fault: RetryFault, retryQuantity: number) {
  const first = submitOrder(
    emptyLedger,
    policy,
    { key: retryFixture.key, quantity: retryFixture.originalQuantity },
    fault === "before",
  );
  const second = submitOrder(first.ledger, policy, {
    key: retryFixture.key,
    quantity: retryQuantity,
  });
  const client =
    second.outcome === "rejected"
      ? "conflict"
      : second.outcome === "reused"
        ? "replayed"
        : "created";
  return [
    snapshot(emptyLedger, "none", "waiting"),
    snapshot(first.ledger, first.outcome, "waiting"),
    snapshot(first.ledger, "none", "timeout"),
    snapshot(first.ledger, "none", "waiting"),
    snapshot(second.ledger, second.outcome, client, second.order),
  ];
}

/** Rewindable snapshots of two independent ledgers receiving the same traffic. */
export function replayRetry({
  fault = "after",
  payload = "same",
}: Partial<RetryScenario> = {}): readonly RetryFrame[] {
  if (fault !== "before" && fault !== "after")
    throw new RangeError("Unknown interruption.");
  if (payload !== "same" && payload !== "changed")
    throw new RangeError("Unknown retry payload.");
  const retryQuantity =
    payload === "same"
      ? retryFixture.originalQuantity
      : retryFixture.changedQuantity;
  const plain = trace("plain", fault, retryQuantity);
  const keyed = trace("keyed", fault, retryQuantity);
  return Object.freeze(
    phases.map((phase, index) =>
      Object.freeze({
        phase,
        quantity:
          phase === "retry" || phase === "result"
            ? retryQuantity
            : retryFixture.originalQuantity,
        plain: plain[index],
        keyed: keyed[index],
      }),
    ),
  );
}
