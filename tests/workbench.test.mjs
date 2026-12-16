import test from "node:test";
import assert from "node:assert/strict";
import { api, order, reconcile } from "../server/workbench.ts";
const endpoint = "https://portfolio.example/api/v1";
const invoice = {
  orderId: "PO-1042",
  sku: "OPT-30",
  quantity: 12,
  unitCents: 2450,
  currency: "EUR",
};
const send = (data, props = {}) =>
  api(
    new Request(endpoint + "/reconcile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
      ...props,
    }),
  );
test("order collection and document use the same immutable fixture", async () => {
  for (const [suffix, body] of [
    ["/orders", [order]],
    ["/orders/PO-1042", order],
  ]) {
    const res = await api(new Request(endpoint + suffix));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), body);
  }
});
test("HEAD preserves the status and headers without a body, including error routes", async () => {
  for (const [path, status] of [
    ["/orders/PO-1042", 200],
    ["/missing", 404],
    ["/reconcile", 405],
  ]) {
    const response = await api(
      new Request(endpoint + path, { method: "HEAD" }),
    );
    assert.equal(response.status, status);
    assert.match(response.headers.get("content-type"), /application\/json/);
    if (status === 405) assert.equal(response.headers.get("allow"), "POST");
    assert.equal(response.body, null);
  }
});
test("matching invoice returns an empty list of differences", async () => {
  const r = await send(invoice);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), {
    orderId: "PO-1042",
    matched: true,
    differences: [],
  });
});
test("all mismatched fields appear in deterministic order", async () => {
  const r = await send({
    ...invoice,
    sku: "OTHER",
    quantity: 11,
    unitCents: 1995,
    currency: "USD",
  });
  assert.equal(r.status, 409);
  const body = await r.json();
  assert.equal(body.matched, false);
  assert.deepEqual(
    body.differences.map((x) => x.field),
    ["sku", "quantity", "unitCents", "currency"],
  );
  assert.deepEqual(body.differences[1], {
    field: "quantity",
    expected: 12,
    received: 11,
  });
});
test("a conflict never modifies the expected order", () => {
  reconcile(order, { ...invoice, quantity: 8 });
  assert.deepEqual(reconcile(order, invoice), []);
});
test("unknown orders and endpoints use 404", async () => {
  assert.equal((await send({ ...invoice, orderId: "PO-0000" })).status, 404);
  for (const route of ["/orders/PO-0000", "/missing"])
    assert.equal((await api(new Request(endpoint + route))).status, 404);
});
test("methods return a machine-readable Allow header", async () => {
  const a = await api(new Request(endpoint + "/orders", { method: "POST" }));
  assert.equal(a.status, 405);
  assert.equal(a.headers.get("allow"), "GET, HEAD");
  const b = await api(new Request(endpoint + "/reconcile"));
  assert.equal(b.status, 405);
  assert.equal(b.headers.get("allow"), "POST");
});
test("wrong content type is 415, unparseable JSON is 400", async () => {
  assert.equal(
    (await send({}, { headers: { "content-type": "text/plain" } })).status,
    415,
  );
  assert.equal((await send({}, { body: "{" })).status, 400);
});
for (const [label, value] of [
  ["null", null],
  ["array", []],
  ["no fields", {}],
  ["fractional quantity", { ...invoice, quantity: 2.5 }],
  ["negative value", { ...invoice, unitCents: -5 }],
  ["oversized identifier", { ...invoice, orderId: "a".repeat(65) }],
  ["unsafe magnitude", { ...invoice, quantity: 2e14 }],
]) {
  test("invalid input receives 422: " + label, async () =>
    assert.equal((await send(value)).status, 422),
  );
}
test("rejects large declared and streamed request bodies", async () => {
  assert.equal(
    (
      await send(invoice, {
        headers: {
          "content-type": "application/json",
          "content-length": "9000",
        },
      })
    ).status,
    413,
  );
  assert.equal((await send({}, { body: " ".repeat(8300) })).status, 413);
});
test("concurrent requests are isolated", async () => {
  const results = await Promise.all([
    send(invoice),
    send({ ...invoice, quantity: 4 }),
    send(invoice),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 409, 200],
  );
});
test("invoice numbers must be whole even if the decimal would round to an integer", async () => {
  for (const [field, token, status] of [
    ["quantity", "12.0000000000000001", 422],
    ["unitCents", "2450.00000000000001", 422],
    ["unitCents", "1e-500", 422],
    ["quantity", "12e0", 200],
    ["quantity", "1.2e1", 200],
    ["unitCents", "2450.000", 200],
  ]) {
    const body = JSON.stringify({ ...invoice, [field]: "TOKEN" }).replace(
      '"TOKEN"',
      token,
    );
    assert.equal((await send({}, { body })).status, status, token);
  }
});
