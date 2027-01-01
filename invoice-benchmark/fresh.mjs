// Separate synthetic ledgers for the second run. Totals and part counts are
// transcribed inputs. The scorer loads the answer key from a different file.
const stamp = (time) => "2026-11-23T" + time + ":00Z";
const rows = [];
const notes = [
  "Invoice review: purchase order price, net charge and credit note",
  "Receipt signed? Check billed items with the receiving dock.",
  "Please confirm the approved purchase order and invoice total.",
  "The warehouse says all units arrived. Signed receipt requested.",
  "Can the supplier explain the difference on this bill?",
  "Forwarded by logistics. Dispatch complete. Warehouse notified.",
];

function ledger(key, sku, currency, rate, billed, total, noise, query) {
  const scope = { orderId: "BUY-" + key, sku, lineId: "L" + key.slice(-2), shipment: "S" + key };
  const sources = [];
  const row = { key, scope, sources, asOf: stamp("17:00"), query };
  rows.push(row);
  function put(tag, kind, title, text, line, time = "10:00", extra = {}) {
    const doc = { id: key + tag, orderId: scope.orderId, kind, title, text, at: stamp(time), line, ...extra };
    sources.push(doc);
    return doc;
  }
  const item = { sku, lineId: scope.lineId, shipment: scope.shipment };
  const cost = { ...item, type: "commercial", currency, unitPriceMinor: rate };
  const invoice = put("B", "Invoice", "Invoice register", sku + " × " + billed,
    { ...cost, quantity: billed, totalMinor: total });
  for (let i = 0; i < noise; i++) {
    // Mix messages with real commercial records for other lines and orders.
    const n = (i + Number(key)) % notes.length;
    if (i % 4 === 3) {
      put("X" + i, "Invoice", "Supplier invoice", notes[n],
        { ...invoice.line, lineId: "other" });
    } else if (i % 4 === 2) {
      put("X" + i, "Invoice", "Billed units", notes[n], invoice.line,
        "09:40", { orderId: "NEIGHBOR-" + key });
    } else put("X" + i, "Support note", "Forward", notes[n]);
  }
  return {
    invoice, row,
    order(quantity, totalMinor, overrides = {}) {
      return put("P", "Purchase order", "Order confirmation", sku + " × " + quantity,
        { ...cost, shipment: undefined, quantity, totalMinor, ...overrides }, "07:00");
    },
    credit(n, quantity, totalMinor, overrides = {}) {
      return put("C" + n, "Credit note", "Credit memo", "Return adjustment",
        { ...cost, invoiceId: invoice.id, quantity, totalMinor, ...overrides }, "15:00");
    },
    count(n, quantity, missing, overrides = {}) {
      return put("R" + n, "Goods receipt", "Inbound receipt", "Intake of " + quantity,
        { ...item, type: "receiving", signed: true, closed: missing !== null,
          part: n || undefined, quantity, unreceivedBilledUnits: missing ?? 0, ...overrides },
        (10 + n) + ":30");
    },
    copy(doc, overrides = {}) {
      sources.push({ ...doc, id: doc.id + "-bis", ...overrides });
    },
  };
}

let l = ledger("4207", "Brush", "GBP", 150, 16, 2400, 9, "Why is the invoice £6 higher than the order?");
l.order(12, 1800);
l = ledger("5931", "Relay", "EUR", 1999, 8, 15992, 0, "Wie hoch ist die Differenz zwischen Rechnung und Bestellung?");
l.order(10, 19990);
l = ledger("2764", "Gasket", "USD", 75, 120, 9000, 12, "What caused the invoice discrepancy?");
l.order(108, 8100);
l = ledger("8328", "Crate", "EUR", 880, 9, 7920, 5, "What is the difference between the invoice and the order?");
l.order(9, 7920);
l = ledger("6413", "Fuse", "EUR", 330, 17, 5610, 3, "Warum ist die Rechnung 6,60 € höher?");
l.order(15, 4950);
l = ledger("4529", "Towel", "GBP", 60, 200, 12000, 1, "What is the invoice variance?");
l.order(150, 9000);

l = ledger("1283", "Light", "EUR", 750, 11, 8250, 8, "What is the invoice difference after credit notes?");
l.order(8, 6000); l.credit(1, 2, 1500);
l = ledger("8791", "Tee", "USD", 50, 80, 4000, 7, "What is the net invoice difference?");
l.order(65, 3250); l.credit(1, 5, 250); l.credit(2, 10, 500);
l = ledger("5762", "Shim", "GBP", 235, 25, 5875, 10, "Wie hoch ist die Differenz nach Gutschrift?");
l.order(24, 5640); l.credit(1, 4, 940);
l = ledger("3966", "Cork", "EUR", 5, 600, 3000, 0, "What is the invoice difference after credit?");
l.order(400, 2000); l.credit(1, 600, 3000);
l = ledger("9973", "Battery", "USD", 450, 15, 6750, 4, "What is the net invoice difference?");
l.order(12, 5400); l.credit(1, 3, 1350); l.row.asOf = stamp("14:59");

l = ledger("7521", "Mat", "GBP", 700, 31, 21700, 11, "Did we receive all 31 items?");
l.count(0, 29, 2);
l = ledger("8104", "Blade", "EUR", 15, 90, 1350, 4, "Wie viele Teile wurden geliefert?");
l.count(1, 48, null); l.count(2, 42, 0);
l = ledger("5530", "Coil", "USD", 500, 33, 16500, 9, "How many items were received?");
l.count(1, 8, null); l.count(2, 12, null); l.count(3, 9, 4);
l = ledger("6119", "Hook", "GBP", 10, 75, 750, 0, "Were all the pieces delivered?");
l.count(0, 0, 75);
l = ledger("9071", "Hose", "EUR", 105, 13, 1365, 6, "Wurden alle 13 Stück geliefert?");
l.count(0, 12, 1); l.credit(1, 1, 105);
l = ledger("2675", "Bar", "USD", 80, 15, 1200, 2, "How many units were delivered?");
l.count(0, 15, 0); l.copy(l.invoice, { at: stamp("17:01") });
l = ledger("3604", "Shaft", "EUR", 650, 6, 3900, 8, "Did six pieces arrive?");
l.count(1, 2, null); l.count(2, 4, 0); l.count(0, 6, 0, { shipment: "Truck-B" });

l = ledger("1108", "Wheel", "GBP", 710, 10, 7100, 5, "How many units were delivered?");
l.count(1, 2, null); l.count(2, 2, null); l.count(3, 4, null); l.count(4, 2, 0);
l = ledger("9427", "Latch", "EUR", 340, 9, 3060, 3, "Why is the invoice higher than the order?");
l.order(8, 2720); l.invoice.title = "Faktura";

l = ledger("4984", "Stop", "GBP", 630, 6, 3780, 4, "Were all the items delivered?");
l.count(1, 3, null);
l = ledger("5526", "Knob", "EUR", 340, 6, 2040, 8, "How many units were delivered?");
l.count(1, 3, null); l.count(3, 3, 0);
l = ledger("3037", "Magnet", "USD", 220, 14, 3080, 11, "Did we receive all 14 pieces?");
const disputed = l.count(0, 14, 0);
l.copy(disputed, { title: "Archive", text: "Recheck", line: { ...disputed.line, quantity: 13, unreceivedBilledUnits: 1 } });
l = ledger("7831", "Bead", "GBP", 90, 10, 900, 2, "What is the invoice discrepancy?");
l.order(7, 630); l.copy(l.invoice);
l = ledger("4763", "Tape", "EUR", 450, 25, 11250, 5, "What is the invoice difference?");
l.copy(l.order(23, 10350), { title: "Legacy", text: "", line: { ...l.invoice.line, quantity: 21, totalMinor: 9450 } });
l = ledger("6637", "Seat", "GBP", 3200, 9, 28800, 1, "What is the net invoice difference?");
l.order(8, 25600); l.credit(1, 5, 16000); l.credit(2, 5, 16000);
l = ledger("8845", "Glass", "USD", 355, 21, 7455, 3, "What is the invoice difference after credit?");
l.order(20, 7100); l.credit(1, 1, 355, { invoiceId: "other" });
l = ledger("3106", "Nut", "EUR", 20, 500, 10000, 7, "Wurde die Rechnung bezahlt?");
l.order(500, 10000); l.count(0, 500, 0);
l = ledger("5994", "Seal", "GBP", 130, 9, 1170, 10, "How many items were received?");
l.row.omit = l.count(0, 9, 0).id;
l = ledger("8710", "Tube", "EUR", 930, 37, 34410, 4, "Why is the invoice €9.31 higher?");
l.order(36, 33480);
l = ledger("9264", "Pump", "GBP", 470, 20, 9400, 0, "How many pieces were received for BUY-9265?");
l.count(0, 20, 0);
l = ledger("5628", "Roll", "USD", 50, 150, 7500, 6, "What is the invoice variance?");
l.order(130, 6500, { currency: "GBP" });

export const fresh = rows;
