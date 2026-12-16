import { get } from "./dom.ts";
import type { Invoice, Order } from "../server/workbench.ts";
import { invoiceFor } from "./invoice-review.ts";
import { mountReview } from "./review-client.ts";
export function mountApiClient() {
  const presets = get<HTMLSelectElement>("#api-preset"),
    body = get<HTMLTextAreaElement>("#api-body"),
    send = get<HTMLButtonElement>("#api-send");
  const out = get("#api-output"),
    status = get("#api-status"),
    announce = get("#api-announcement");
  let controller: AbortController | undefined;
  const review = get<HTMLFormElement>("#review-form");
  const order: Order = JSON.parse(review.dataset.order!);
  const base = invoiceFor(order);
  const readOrderPath = "/api/v1/orders/" + encodeURIComponent(order.id);
  let reviewedInvoice: Invoice | undefined;
  function submitInvoice(payload: string, signal: AbortSignal) {
    return fetch("/api/v1/reconcile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      signal,
    });
  }
  function resetResult() {
    controller?.abort();
    controller = undefined;
    send.disabled = false;
    out.textContent = "Send a request to inspect its response.";
    status.textContent = "Ready";
    delete status.dataset.tone;
    announce.textContent = "";
  }
  function configure() {
    resetResult();
    const read = presets.value === "order";
    get("#body-group").hidden = read;
    get("#api-endpoint").textContent = read
      ? "GET " + readOrderPath
      : "POST /api/v1/reconcile";
    const invoice = {
      ...(presets.value === "review" && reviewedInvoice
        ? reviewedInvoice
        : base),
    };
    if (presets.value === "quantity") invoice.quantity += 2;
    if (presets.value === "wrong") invoice.orderId = "PO-0000";
    if (presets.value === "invalid") invoice.quantity = -2;
    body.value = JSON.stringify(invoice, null, 2);
  }
  mountReview(review, order, submitInvoice, (invoice) => {
    reviewedInvoice = { ...invoice };
    get<HTMLOptionElement>('option[value="review"]', presets).hidden = false;
    presets.value = "review";
    configure();
    location.hash = "demo";
    get("#demo").scrollIntoView({ block: "start" });
    presets.focus({ preventScroll: true });
  });
  presets.disabled = false;
  body.addEventListener("input", resetResult);
  presets.onchange = configure;
  configure();
  send.onclick = async () => {
    controller?.abort();
    const active = new AbortController();
    controller = active;
    send.disabled = true;
    delete status.dataset.tone;
    status.textContent = "Sending…";
    out.textContent = "Waiting for the service…";
    const timeout = setTimeout(() => active.abort(), 9000),
      start = performance.now();
    try {
      const read = presets.value === "order";
      const response = read
        ? await fetch(readOrderPath, { signal: active.signal })
        : await submitInvoice(body.value, active.signal);
      const result = await response.json();
      if (controller !== active) return;
      const elapsed = Math.max(1, Math.round(performance.now() - start));
      out.textContent = JSON.stringify(result, null, 2);
      status.textContent = `HTTP ${response.status} · ${elapsed} ms`;
      status.dataset.tone = response.ok ? "good" : "attention";
      announce.textContent = `HTTP ${response.status}. ${result.error ?? (result.matched === false ? "Differences found." : "Request completed.")}`;
    } catch {
      if (controller === active) {
        status.dataset.tone = "attention";
        status.textContent = "Request failed";
        out.textContent =
          "The service could not be reached. You can resend this request.";
        announce.textContent = "Request failed.";
      }
    } finally {
      clearTimeout(timeout);
      if (controller === active) send.disabled = false;
    }
  };
}
