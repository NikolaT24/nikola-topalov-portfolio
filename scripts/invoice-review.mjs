import { order, reconcile } from "../server/workbench.ts";
import { invoiceFor, money, reviewSummary } from "../src/invoice-review.ts";
import { escape } from "./layout.mjs";
import { icon } from "./icons.mjs";

const sample = { ...invoiceFor(order), quantity: order.quantity + 2 };
const example = reviewSummary(order, sample, reconcile(order, sample));

export function invoiceReview() {
  return `<section class="case-section invoice-review" id="client-review" aria-labelledby="review-title">
    <h2 id="review-title">Review an invoice</h2>
    <p class="section-copy">A supplier billed ${sample.quantity} units against an order for ${order.quantity}. Check the difference, change an amount, or bring the same request into the developer console. This example uses fictional records.</p>
    <div class="invoice-desk">
      <form class="review-form" id="review-form" data-order="${escape(JSON.stringify(order))}">
        <div class="review-document"><h3>Purchase order</h3><span>${escape(order.id)}</span></div>
        <table class="invoice-fields"><caption class="sr">Purchase order and editable invoice for item ${escape(order.sku)}</caption>
          <thead><tr><th scope="col">Field</th><th scope="col">Order</th><th scope="col">Invoice</th></tr></thead>
          <tbody><tr><th scope="row">Item</th><td>${escape(order.sku)}</td><td>${escape(sample.sku)}</td></tr>
          <tr><th scope="row">Quantity</th><td>${order.quantity}</td><td><label class="sr" for="review-quantity">Invoice quantity</label><input id="review-quantity" inputmode="numeric" type="number" step="1" min="1" max="1000000" required value="${sample.quantity}" disabled></td></tr>
          <tr><th scope="row">Unit price <span>(EUR)</span></th><td>${money(order.unitCents)}</td><td><label class="sr" for="review-price">Invoice unit price in euros</label><input id="review-price" type="text" inputmode="decimal" required maxlength="20" value="${(sample.unitCents / 100).toFixed(2)}" disabled></td></tr>
          </tbody><tfoot><tr><th scope="row">Line total</th><td>${money(order.quantity * order.unitCents)}</td><td><output id="review-total" for="review-quantity review-price">${money(sample.quantity * sample.unitCents)}</output></td></tr></tfoot>
        </table>
        <button type="submit" class="button review-submit" id="review-submit" disabled>Check invoice</button>
        <noscript><p>The sample comparison is shown here. Enable JavaScript to edit the invoice and run a live check.</p></noscript>
      </form>
      <div class="review-result" id="review-result" data-state="conflict">
        <p class="review-status" id="review-status">Sample comparison</p>
        <h3 id="review-headline">${escape(example.headline)}</h3>
        <ul id="review-differences">${example.lines.map((line) => `<li>${escape(line)}</li>`).join("")}</ul>
        <p id="review-next">${escape(example.next)}</p>
        <div class="review-tools" id="review-tools" hidden>
          <button type="button" class="review-action" id="review-copy">Copy handoff note</button>
          <button type="button" class="review-action" id="review-console">Open request in console</button>
        </div><div id="review-manual" hidden><label for="review-note">Handoff note</label><textarea id="review-note" rows="4" readonly></textarea></div>
        <p class="sr" id="review-message" role="status" aria-atomic="true"></p>
      </div>
    </div>
  </section>`;
}
export function desktopReview() {
  return `<section class="case-section" id="desktop-client" aria-labelledby="desktop-title">
    <h2 id="desktop-title">Invoice review in Java Swing</h2>
    <div class="desktop-study">
      <div class="desktop-notes">
        <p>Which line explains the extra €49? This desktop client puts the purchase order and invoice side by side. Filter the table to see just the fields that differ.</p>
        <p>The table model keeps the complete comparison in memory. A Swing row filter controls which rows the buyer sees. Choose <em>Offsetting differences</em> to see how the totals can agree while the quantity and unit price differ.</p>
        <a class="button secondary" href="/downloads/InvoiceReview.java" download>${icon("download")}Download Java client</a>
        <p class="desktop-run">With JDK 17 or later, run <code>java InvoiceReview.java</code> from the download folder.</p>
        <a class="text-link" href="/source/InvoiceReview.java">Read the Java source</a>
      </div>
      <figure><a href="/media/invoice-swing.png" aria-label="View full-size screenshot of the Java Swing invoice inspector"><img src="/media/invoice-swing.png" width="700" height="360" loading="lazy" decoding="async" alt="The desktop invoice inspector compares 12 units ordered with 14 invoiced at €24.50 per unit."></a><figcaption>Offline desktop client · Sample order ${escape(order.id)}</figcaption></figure>
    </div>
  </section>`;
}

export function requestConsole() {
  return `<div class="demo-instrument api-controls"><div class="instrument-head">Request<span>HTTP / JSON</span></div><label for="api-preset">Example request</label><select id="api-preset" disabled><option value="order">Read purchase order</option><option value="match">Matching invoice</option><option value="quantity">Quantity mismatch</option><option value="wrong">Unknown order</option><option value="invalid">Invalid quantity</option><option value="review" hidden>Invoice from review</option></select><p class="endpoint" id="api-endpoint">GET /api/v1/orders/${escape(order.id)}</p><div id="body-group" hidden><label for="api-body">Request body</label><textarea id="api-body" rows="8" spellcheck="false" autocapitalize="off"></textarea></div><button id="api-send" class="button primary" disabled>${icon("play")}Send request</button></div><div class="demo-instrument response"><div class="instrument-head">Response<span id="api-status">Ready</span></div><pre id="api-output" tabindex="0">Send a request to inspect its response.</pre><p id="api-announcement" role="status" class="sr"></p></div>`;
}
