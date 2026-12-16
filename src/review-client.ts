import type { Invoice, Order } from "../server/workbench.ts";
import { get } from "./dom.ts";
import { translateText } from "./localize.ts";
import { wholeInput } from "./whole-input.ts";
import {
  confirmedFindings,
  invoiceFor,
  money,
  reviewSummary,
  unitPriceCents,
} from "./invoice-review.ts";

type SubmitInvoice = (body: string, signal: AbortSignal) => Promise<Response>;

export function mountReview(
  form: HTMLFormElement,
  order: Order,
  submitInvoice: SubmitInvoice,
  inspect: (invoice: Invoice) => void,
) {
  const quantity = get<HTMLInputElement>("#review-quantity", form);
  const price = get<HTMLInputElement>("#review-price", form);
  const submit = get<HTMLButtonElement>("#review-submit", form);
  const total = get<HTMLOutputElement>("#review-total", form);
  const result = get("#review-result");
  const status = get("#review-status", result);
  const headline = get("#review-headline", result);
  const differences = get("#review-differences", result);
  const next = get("#review-next", result);
  const tools = get("#review-tools", result);
  const copy = get<HTMLButtonElement>("#review-copy", result);
  const manual = get("#review-manual", result);
  const note = get<HTMLTextAreaElement>("#review-note", result);
  const message = get("#review-message", result);
  let controller: AbortController | undefined;
  let checked: { invoice: Invoice; note: string } | undefined;

  function draft() {
    const cents = unitPriceCents(price.value);
    price.setCustomValidity(
      cents === undefined
        ? translateText(
            "Enter a price from 0 to 10,000 EUR with up to two decimal places.",
          )
        : "",
    );
    const count = wholeInput(quantity.value, 1, 1_000_000);
    quantity.setCustomValidity(
      count === null
        ? translateText("Enter a whole quantity from 1 to 1,000,000.")
        : "",
    );
    if (cents === undefined || count === null) return undefined;
    return { ...invoiceFor(order), quantity: count, unitCents: cents };
  }

  function showState(
    state: string,
    label: string,
    title: string,
    detail: string,
    items: readonly string[] = [],
  ) {
    result.dataset.state = state;
    status.textContent = label;
    headline.textContent = title;
    next.textContent = detail;
    differences.replaceChildren(
      ...items.map((item) => {
        const row = document.createElement("li");
        row.textContent = item;
        return row;
      }),
    );
    tools.hidden = !checked;
    manual.hidden = true;
    note.value = "";
    copy.textContent = "Copy handoff note";
  }

  function invalidate() {
    controller?.abort();
    controller = undefined;
    checked = undefined;
    submit.disabled = false;
    const invoice = draft();
    total.value = invoice ? money(invoice.quantity * invoice.unitCents) : "—";
    if (result.dataset.state !== "draft") {
      showState(
        "draft",
        "Edited invoice",
        "Ready to check",
        "Check the invoice to update the comparison.",
      );
      message.textContent = "Invoice edited. Check it to update the result.";
    }
  }

  quantity.disabled = price.disabled = submit.disabled = false;
  if (document.documentElement.lang === "de")
    price.defaultValue = price.defaultValue.replace(".", ",");
  if (
    quantity.value !== quantity.defaultValue ||
    price.value !== price.defaultValue
  )
    invalidate();
  form.addEventListener("input", invalidate);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const invoice = draft();
    if (!form.reportValidity() || !invoice) return;
    controller?.abort();
    const active = new AbortController();
    controller = active;
    checked = undefined;
    submit.disabled = true;
    total.value = money(invoice.quantity * invoice.unitCents);
    showState("pending", "Checking invoice", "Comparing records…", "");
    message.textContent = "Checking the invoice against the order.";
    const timeout = setTimeout(() => active.abort(), 9000);
    try {
      const response = await submitInvoice(
        JSON.stringify(invoice),
        active.signal,
      );
      const data: unknown = await response.json();
      if (controller !== active) return;
      const findings = confirmedFindings(data, order.id, response.status, {
        order,
        invoice,
      });
      const summary = reviewSummary(order, invoice, findings);
      checked = {
        invoice,
        note: summary.note.split("\n").map(translateText).join("\n"),
      };
      showState(
        findings.length ? "conflict" : "match",
        "Live result · HTTP " + response.status,
        summary.headline,
        summary.next,
        summary.lines,
      );
      message.textContent =
        translateText(summary.headline) + ". " + translateText(summary.next);
    } catch {
      if (controller !== active) return;
      showState(
        "error",
        "Request failed",
        "The check did not finish",
        "Your entries are still here. Run the check again.",
      );
      message.textContent = "Unable to check the invoice. You can try again.";
    } finally {
      clearTimeout(timeout);
      if (controller === active) {
        controller = undefined;
        submit.disabled = false;
      }
    }
  });

  get<HTMLButtonElement>("#review-console", result).addEventListener(
    "click",
    () => {
      if (checked) inspect(checked.invoice);
    },
  );
  copy.addEventListener("click", async () => {
    const current = checked;
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current.note);
      if (current !== checked) return;
      copy.textContent = "Note copied";
      message.textContent = "Handoff note copied.";
    } catch {
      if (current !== checked) return;
      manual.hidden = false;
      note.value = current.note;
      note.focus();
      note.select();
      message.textContent = "The handoff note is selected for copying.";
    }
  });
}
