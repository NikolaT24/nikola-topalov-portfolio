import { test, expect } from "./fixture.mjs";

const workbench = "/work/procurement-workbench/#client-review";

test("a buyer can check, hand off, replay and correct the same invoice", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Clipboard unavailable");
        },
      },
      configurable: true,
    }),
  );
  await page.goto("/");
  const project = page.locator('[data-work-row="procurement-workbench"]');
  await expect(
    project.getByRole("link", { name: "Replay the timeout" }),
  ).toHaveAttribute("href", "/work/procurement-workbench/#lost-reply");
  await project
    .getByRole("link", { name: "Review an invoice", exact: true })
    .click();
  await expect(page).toHaveURL(/#client-review$/);
  const check = page.getByRole("button", { name: "Check invoice" });
  await check.click();
  await expect(page.locator("#review-status")).toContainText("409");
  await expect(page.locator("#review-headline")).toHaveText(
    "€49.00 above order",
  );
  await page.getByRole("button", { name: "Copy handoff note" }).click();
  const note = page.getByRole("textbox", { name: "Handoff note" });
  await expect(note).toBeFocused();
  expect(await note.inputValue()).toContain("Confirm the delivered quantity");
  const value = JSON.parse((await note.inputValue()).split("\n").at(-1));
  await page.getByRole("button", { name: "Open request in console" }).click();
  await expect(page).toHaveURL(/#demo$/);
  await expect(page.locator("#api-preset")).toBeFocused();
  expect(JSON.parse(await page.locator("#api-body").inputValue())).toEqual(
    value,
  );
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator("#api-status")).toContainText("HTTP 409");
  expect(
    JSON.parse(await page.locator("#api-output").innerText()).differences[0]
      .received,
  ).toBe(14);
  await page.getByLabel("Invoice quantity", { exact: true }).fill("12");
  await expect(page.locator("#review-tools")).toBeHidden();
  await expect(page.locator("#review-total")).toHaveText("€294.00");
  await check.click();
  await expect(page.locator("#review-status")).toContainText("200");
  await expect(page.locator("#review-headline")).toHaveText(
    "Invoice matches the order",
  );
});

test("equal totals with two discrepancies remain actionable after a network failure", async ({
  page,
}) => {
  await page.goto(workbench);
  await page.getByLabel("Invoice quantity", { exact: true }).fill("24");
  await page.getByLabel("Invoice unit price in euros").fill("12,25");
  const check = page.getByRole("button", { name: "Check invoice" });
  await page.route("**/api/v1/reconcile", (route) => route.abort(), {
    times: 1,
  });
  await check.click();
  await expect(page.locator("#review-result")).toHaveAttribute(
    "data-state",
    "error",
  );
  await expect(page.getByLabel("Invoice unit price in euros")).toHaveValue(
    "12,25",
  );
  await check.click();
  await expect(page.locator("#review-headline")).toHaveText(
    "Equal totals, different terms",
  );
  await expect(page.locator("#review-differences li")).toHaveCount(2);
  await expect(page.locator("#review-status")).toContainText("409");
});

test("editing cancels an older comparison without overwriting the newer result", async ({
  page,
}) => {
  let arrived, release;
  const first = new Promise((resolve) => {
    arrived = resolve;
  });
  const delayed = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/v1/reconcile",
    async (route) => {
      arrived();
      await delayed;
      await route
        .fulfill({
          status: 409,
          json: {
            orderId: "PO-1042",
            matched: false,
            differences: [{ field: "quantity", expected: 12, received: 14 }],
          },
        })
        .catch(() => {});
    },
    { times: 1 },
  );
  await page.goto(workbench);
  const check = page.getByRole("button", { name: "Check invoice" });
  await check.click();
  await first;
  try {
    await page.getByLabel("Invoice quantity", { exact: true }).fill("12");
    await check.click();
    await expect(page.locator("#review-headline")).toHaveText(
      "Invoice matches the order",
    );
  } finally {
    release();
  }
  await expect(page.locator("#review-status")).toContainText("HTTP 200");
});

test.describe("invoice fallback", () => {
  test.use({ javaScriptEnabled: false });
  test("the field difference and next action are readable without scripting", async ({
    page,
  }) => {
    await page.goto(workbench);
    await expect(page.locator("#review-headline")).toHaveText(
      "€49.00 above order",
    );
    await expect(page.locator("#review-next")).toContainText("buyer");
    await expect(
      page.getByRole("button", { name: "Check invoice" }),
    ).toBeDisabled();
  });
});

test("the German invoice uses decimal commas and rejects rounded fractions", async ({
  page,
}) => {
  await page.goto("/de" + workbench);
  const count = page.locator("#review-quantity");
  const price = page.locator("#review-price");
  await expect(price).toBeEnabled();
  await expect(price).toHaveValue("24,50");
  await count.fill("12.00000000000000001");
  await expect(page.locator("#review-total")).toHaveText("—");
  await count.fill("12");
  await page.locator("#review-submit").click();
  await expect(page.locator("#review-status")).toContainText("200");
});
