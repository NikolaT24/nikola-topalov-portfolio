// Inputs only. These helpers transcribe compact ledger entries into source records.
// No import from the investigator, demo, or answer key. Totals are supplied.
const stamp = (time) => `2026-09-07T${time}:00Z`;

function file(orderId, lineId, sku, shipment, currency, rate) {
  function row(id, kind, time, text, fields, other = {}) {
    return {
      id, kind, at: stamp(time), orderId, title: kind, text,
      line: { lineId, sku, ...fields }, ...other,
    };
  }
  const commercial = { type: "commercial", currency, unitPriceMinor: rate };
  return {
    scope: { orderId, lineId, sku, shipment },
    po: (id, quantity, totalMinor, overrides) =>
      row(id, "Purchase order", "07:15", `Approved order for ${quantity} ${sku}.`,
        { ...commercial, quantity, totalMinor, ...overrides }),
    bill: (id, quantity, totalMinor, overrides) =>
      row(id, "Invoice", "08:00", `Billed ${quantity} units, ${currency} ${totalMinor / 100}.`,
        { ...commercial, shipment, quantity, totalMinor, ...overrides }),
    receipt: (id, quantity, missing, time, overrides, other) =>
      row(id, "Goods receipt", time, `Warehouse count: ${quantity} ${sku}.`,
        { type: "receiving", shipment, quantity, closed: missing !== null,
          signed: true, unreceivedBilledUnits: missing ?? 0, ...overrides }, other),
    credit: (id, invoiceId, quantity, totalMinor, overrides) =>
      row(id, "Credit note", "11:30", `Credit against ${invoiceId}: ${quantity} units.`,
        { ...commercial, shipment, invoiceId, quantity, totalMinor, ...overrides }),
    note: (id, text) => ({ id, kind: "Support note", title: "Message", text,
      at: stamp("08:45"), orderId }),
  };
}

const rows = [];
function add(key, f, query, sources, time = "14:00", omit) {
  rows.push({ key, query, sources, scope: f.scope, asOf: stamp(time), omit });
}

let f = file("PO-781", "4", "WAX", "North", "GBP", 375);
add("larch", f, "How many units were delivered for PO-781?", [
  f.receipt("R1", 6, 0, "10:18", {}, { orderId: "PO-782" }),
  f.bill("INV-51", 6, 2250), f.receipt("R2", 5, 1, "10:19"),
  f.note("M1", "All six arrived according to dispatch."),
]);

f = file("PO-8794", "07", "B-9", "West", "USD", 145);
add("quartz", f, "Wie viele Stück wurden geliefert?", [
  f.receipt("G8", 11, 0, "12:02"), f.bill("I8", 11, 1595),
  f.receipt("G9", 4, 7, "12:03", { shipment: "East" }),
]);

f = file("PO-323", "27", "Ink", "Ship4", "EUR", 750);
add("balsa", f, "Why is INV-865 €22.50 higher than PO-323?", [
  f.po("A3", 5, 3750), f.bill("INV-865", 8, 6000),
  f.po("A4", 8, 6000, { lineId: "28" }),
]);

f = file("PO-912", "1", "PIN", "K", "GBP", 205);
add("birch", f, "What is the invoice difference?", [
  f.bill("T5", 3, 615), f.po("B7", 8, 1640),
]);

f = file("PO-613", "6", "T-1", "A8", "EUR", 100);
add("cedar", f, "Were all the items delivered?", [
  f.receipt("F1", 5, 0, "09:15"), f.bill("D1", 5, 500),
  f.receipt("F2", 3, 2, "09:18", {}, { title: "Archive", text: "Recount" }),
  f.note("J1", "Signed receipt at dock"), f.note("J2", "Invoice price"),
  f.note("J3", "Unit charge billed"),
]);

f = file("PO-942", "8", "Kit", "A", "EUR", 425);
add("elm", f, "What caused the invoice discrepancy?", [
  f.po("P1", 4, 1700), f.po("P2", 3, 1275), f.bill("X1", 5, 2125),
]);

f = file("PO-263", "C", "Toner", "X", "EUR", 215);
add("ash", f, "Was ist die Differenz zwischen Rechnung und Bestellung?", [
  f.po("P3", 9, 1935), f.bill("X2", 10, 2150, { currency: "USD" }),
]);

f = file("PO-652", "40", "Box", "R1", "USD", 193);
add("fir", f, "How many units were received?", [
  f.bill("T8", 10, 1930), f.receipt("L1", 6, null, "08:20"),
]);

f = file("PO-518", "2", "Valve", "N3", "EUR", 210);
add("maple", f, "Did we receive all 9 units?", [
  f.receipt("R8", 4, 2, "10:31", { part: 2 }),
  f.bill("H4", 9, 1890), f.receipt("R7", 3, null, "09:11", { part: 1 }),
]);

f = file("PO-371", "5", "Clip", "B", "GBP", 99);
add("willow", f, "Wurden alle 18 Stück geliefert?", [
  f.receipt("U2", 5, null, "09:20", { part: 2 }), f.bill("I6", 18, 1782),
  f.receipt("U1", 10, null, "09:01", { part: 1 }),
  f.receipt("U3", 3, 0, "09:30", { part: 3 }),
]);

f = file("PO-846", "20", "Lid", "Sea", "EUR", 220);
add("plum", f, "How many units were delivered?", [
  f.bill("J8", 10, 2200), f.receipt("R4", 10, 0, "12:30", { part: 2 }),
]);

f = file("PO-878", "15", "Rod", "L2", "EUR", 225);
add("hazel", f, "Were all the units delivered?", [
  f.bill("I4", 7, 1575), f.receipt("S1", 4, null, "09:45", { part: 1 }),
  f.receipt("S2", 3, 0, "11:45", { part: 2 }),
], "11:44");

f = file("PO-610", "1", "Wire", "Air", "EUR", 128);
add("pine", f, "How many units were received?", [
  f.bill("D5", 4, 512), f.bill("D6", 4, 512), f.receipt("V5", 4, 0, "10:44"),
]);

f = file("PO-901", "A", "Seal", "Car", "GBP", 355);
add("teak", f, "What caused the invoice discrepancy?", [
  f.po("A9", 1, 355), f.bill("D7", 2, 710), f.bill("D7", 2, 710),
]);

f = file("PO-944", "X", "Screw", "Z", "EUR", 25);
add("oak", f, "Why is the invoice higher than the order?", [
  f.bill("H8", 12, 300), f.po("E6", 8, 200),
  f.bill("H9", 13, 325, { sku: "Nut" }),
]);

f = file("PO-235", "3", "Oil", "One", "EUR", 810);
add("alder", f, "What is the net invoice difference after credit?", [
  f.bill("N1", 12, 9720), f.credit("K1", "N1", 2, 1620), f.po("E1", 10, 8100),
]);

f = file("PO-858", "6", "Tool", "Three", "USD", 310);
add("beech", f, "What is the invoice difference after credit notes?", [
  f.credit("K3", "N2", 2, 620), f.po("E2", 4, 1240),
  f.credit("K2", "N2", 1, 310), f.bill("N2", 9, 2790),
]);

f = file("PO-233", "11", "Cable", "P", "GBP", 930);
add("juniper", f, "Wie hoch ist die Differenz nach Gutschrift?", [
  f.po("E3", 5, 4650), f.bill("N3", 6, 5580), f.credit("K4", "N3", 2, 1860),
]);

f = file("PO-5182", "9", "Pad", "Rail", "EUR", 75);
add("apple", f, "What is the invoice difference after credit?", [
  f.bill("N4", 6, 450), f.po("E4", 4, 300), f.credit("K5", "N9", 2, 150),
]);

f = file("PO-382", "2", "Fin", "Gate", "EUR", 50);
add("cherry", f, "What is the net invoice difference?", [
  f.bill("N5", 8, 400), f.po("E5", 3, 150), f.credit("K6", "N5", 9, 450),
]);

f = file("PO-315", "3", "Mesh", "Left", "EUR", 420);
add("lime", f, "What is the invoice difference?", [
  f.po("B5", 2, 840), f.bill("N6", 3, 1260), f.credit("K7", "N6", 1, 420),
], "11:29");

f = file("PO-745", "03", "Fan", "Right", "EUR", 300);
add("bay", f, "How many units were received?", [
  f.bill("N7", 9, 2700), f.credit("K8", "N7", 2, 600),
  f.receipt("S9", 7, 2, "11:21"),
]);

f = file("PO-328", "4", "Nut", "Front", "EUR", 125);
add("reed", f, "How many units were delivered?", [
  f.bill("Y1", 2, 250), f.receipt("Z1", 2, 0, "10:01"),
], "12:00", "Z1");

f = file("PO-989", "B", "Panel", "Door", "EUR", 580);
add("moss", f, "Wurde die Rechnung bezahlt?", [
  f.bill("Y2", 10, 5800), f.credit("C9", "Y2", 10, 5800),
  f.note("M2", "Supplier says paid."),
]);

f = file("PO-773", "17", "Rubber", "Back", "EUR", 710);
add("ivy", f, "Why is the invoice €7.20 higher?", [
  f.po("G1", 3, 2130), f.bill("Y3", 4, 2840),
]);

f = file("PO-981", "5", "Glass", "B1", "GBP", 400);
add("rose", f, "Did we receive all 6 units for PO-982?", [
  f.bill("Y4", 6, 2400), f.receipt("Z4", 6, 0, "10:35"),
]);

f = file("PO-327", "9", "Pen", "Red", "EUR", 680);
add("spruce", f, "How many units were delivered?", [
  f.bill("Y5", 3, 2040), f.receipt("Z5", 3, 0, "09:05", { signed: false }),
  f.note("M3", "Signed receipt confirms delivery of all three units."),
]);

f = file("PO-933", "Q", "Bearing", "N", "EUR", 620);
add("palm", f, "What explains the extra charge on our bill?", [
  f.bill("H2", 7, 4340), f.po("P7", 4, 2480),
  f.note("M4", "Charge on our bill"), f.note("M5", "Extra invoice price"),
  f.note("M6", "Approved purchase order line invoice billed price eur"),
  f.note("M7", "What explains the extra charge on our bill?"),
]);

export const transactions = rows;
