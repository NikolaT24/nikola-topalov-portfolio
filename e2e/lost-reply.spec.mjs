import { expect, test } from "./fixture.mjs";

const workbench = "/work/procurement-workbench/";

function lane(page, policy) {
  return page.locator(`[data-retry-lane="${policy}"]`);
}

async function expectLedger(panel, units, ids) {
  await expect(panel.locator("[data-retry-count]")).toHaveText(
    String(ids.length),
  );
  await expect(panel.locator("[data-retry-units]")).toHaveText(String(units));
  await expect(panel.locator("li code")).toHaveText(ids);
}

test("one retry after a lost reply buys 24 plain units or 12 keyed units, and the trace can restart", async ({
  page,
}) => {
  await page.goto(workbench + "#lost-reply");
  const plain = lane(page, "plain");
  const keyed = lane(page, "keyed");
  const retry = page.getByRole("button", { name: "Retry order", exact: true });

  await expect(plain.locator("[data-retry-client]")).toHaveText("Timed out");
  await expect(keyed.locator("[data-retry-client]")).toHaveText("Timed out");
  await retry.click();
  await expectLedger(plain, 24, ["PO-1001", "PO-1002"]);
  await expectLedger(keyed, 12, ["PO-1001"]);
  await expect(plain.locator("[data-retry-client]")).toContainText("PO-1002");
  await expect(keyed.locator("[data-retry-client]")).toContainText(
    "201 · Replayed PO-1001",
  );

  await page.getByRole("button", { name: "Restart trace" }).click();
  await expect(page.locator("#lost-reply")).toHaveAttribute(
    "data-phase",
    "submit",
  );
  await expectLedger(plain, 0, []);
  await expectLedger(keyed, 0, []);
  await retry.click();
  await expectLedger(plain, 24, ["PO-1001", "PO-1002"]);
  await expectLedger(keyed, 12, ["PO-1001"]);
});

test("an 18-unit retry conflicts with a committed key and succeeds if the first request was lost", async ({
  page,
}) => {
  await page.goto(workbench + "#lost-reply");
  const plain = lane(page, "plain");
  const keyed = lane(page, "keyed");
  const retry = page.getByRole("button", { name: "Retry order", exact: true });
  await page.getByLabel("Retry quantity").selectOption("changed");
  await retry.click();
  await expectLedger(plain, 30, ["PO-1001", "PO-1002"]);
  await expectLedger(keyed, 12, ["PO-1001"]);
  await expect(keyed.locator("[data-retry-client]")).toContainText("409");

  await page.getByLabel("What actually happened?").selectOption("before");
  await expect(page.locator("#lost-reply")).toHaveAttribute(
    "data-phase",
    "timeout",
  );
  await expectLedger(plain, 0, []);
  await expectLedger(keyed, 0, []);
  await retry.click();
  for (const panel of [plain, keyed]) {
    await expectLedger(panel, 18, ["PO-1001"]);
    await expect(panel.locator("[data-retry-client]")).toContainText(
      "201 · Created PO-1001",
    );
    await expect(panel.locator("li")).toContainText("18 units");
  }
});

test("copying an intermediate replay restores its locale, query, scenario and selected step", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value) => {
          window.copiedReplay = value;
        },
      },
    });
  });
  await page.goto("/de" + workbench + "?from=portfolio#lost-reply");
  await page.locator("#retry-fault").selectOption("before");
  await page.locator("#retry-quantity").selectOption("changed");
  const fourthStep = page.locator('[data-retry-step="3"]');
  await fourthStep.click();
  await page.locator("#retry-share").click();
  await expect
    .poll(() => page.evaluate(() => window.copiedReplay))
    .toBeTruthy();

  const copied = new URL(await page.evaluate(() => window.copiedReplay));
  expect(copied.pathname).toBe("/de" + workbench);
  expect(copied.hash).toBe("#lost-reply");
  expect(Object.fromEntries(copied.searchParams)).toMatchObject({
    from: "portfolio",
    replyFault: "before",
    replyQty: "18",
    replyStep: "4",
  });

  await page.goto("about:blank");
  await page.goto(copied.href);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator("#retry-fault")).toHaveValue("before");
  await expect(page.locator("#retry-quantity")).toHaveValue("changed");
  await expect(fourthStep).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#lost-reply")).toHaveAttribute(
    "data-phase",
    "retry",
  );
  await expectLedger(lane(page, "keyed"), 0, []);
  await page.locator("#retry-run").click();
  await expectLedger(lane(page, "keyed"), 18, ["PO-1001"]);
});
