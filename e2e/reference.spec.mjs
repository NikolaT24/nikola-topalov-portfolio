import { test, expect } from "./fixture.mjs";
import { referenceCases } from "../src/reference-check.ts";

test("the first project link has a continuous tap target and opens its evidence", async ({
  page,
}) => {
  for (const [prefix, label] of [
    ["", "RAG prototype"],
    ["/de", "RAG-Prototyp"],
  ]) {
    await page.goto(prefix + "/");
    const stack = page.locator('[data-work-row="paper-trail"] .row-stack');
    await expect(stack).toContainText(label);
    await page.locator(".recruiter-example").click();
    const action = page.locator('.invoice-demo a[href$="#translation"]');
    // Font substitution can reflow the heading above this link on tablets.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await action.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        action.evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          const center = document.elementFromPoint(
            x + width / 2,
            y + height / 2,
          );
          return {
            receivesTap: el.contains(center),
            rects: el.getClientRects().length,
            tallEnough: height >= 44,
          };
        }),
      )
      .toEqual({ receivesTap: true, rects: 1, tallEnough: true });
    await action.click();
    await expect(page).toHaveURL(
      new RegExp(prefix + "/work/paper-trail/#translation$"),
    );
    const comparison = page.locator("#translation");
    await expect(comparison.locator("h2")).toBeInViewport();
    await comparison.locator('input[value="delivery"]').check();
    await comparison
      .locator('.compare-block:visible [data-run="hybrid"]')
      .first()
      .click();
    await expect(page).toHaveURL(
      new RegExp(
        prefix +
          "/work/paper-trail/[?]compare=delivery-after&replay=en-hybrid#demo$",
      ),
    );
    await expect(page.locator("#pt-citations a")).toHaveText([
      "INV-204",
      "GR-118",
    ]);
    await page.locator('[data-preset="variance"]').click();
    await expect(page.locator("#pt-current")).toContainText("49");
    await expect(page.locator("#pt-answer")).toContainText("49");
  }
});

test("the project shortcut opens the reference check and its three counterexamples", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".recruiter-example").click();
  await page.getByRole("link", { name: "Test two e-invoicing rules" }).click();
  await expect(page).toHaveURL(/paper-trail\/#reference-check$/);
  const panel = page.locator("#reference-check");
  await expect(panel.locator("h2")).toBeInViewport();
  await panel.locator("summary").click();
  const examples = panel.locator("[data-ref-example]");
  await expect(examples).toHaveCount(3);
  for (const [index, reference, order] of [
    [0, "missing", true],
    [1, "blank", false],
    [2, "blank", true],
  ]) {
    await examples.nth(index).click();
    await expect(panel.locator('input[name="reference"]:checked')).toHaveValue(
      reference,
    );
    await expect(panel.locator('input[name="order"]:checked')).toHaveValue(
      String(order),
    );
    await expect(
      panel.locator('input[name="reference"]:checked'),
    ).toBeFocused();
    await expect(panel.locator("h3")).toHaveText("Reference check failed", {
      useInnerText: true,
    });
  }
  await panel.locator("[data-ref-reset]").click();
  await expect(panel.locator('input[name="reference"]:checked')).toHaveValue(
    "missing",
  );
});

for (const prefix of ["", "/de"]) {
  test(
    "all 24 reference states agree with the XML replay in " +
      (prefix || "English"),
    async ({ page }) => {
      await page.goto(prefix + "/work/paper-trail/#reference-check");
      const panel = page.locator("#reference-check");
      let newRequests = 0;
      page.on("request", (r) => {
        if (r.url().includes("/api/v1/evidence/retrieve")) newRequests++;
      });
      for (const row of referenceCases) {
        for (const name of ["seller", "buyer", "reference", "order"]) {
          await panel
            .locator('input[name="' + name + '"][value="' + row[name] + '"]')
            .check();
        }
        const result = await panel
          .locator(".ref-result [data-ref-text]:visible")
          .evaluateAll((items) =>
            Object.fromEntries(
              items.map((el) => [el.dataset.refText, el.dataset.refValue]),
            ),
          );
        expect(result.general).toBe(row.base ? "pass" : "fail");
        expect(result.local).toBe(
          row.domestic === null ? "outside" : row.domestic ? "pass" : "fail",
        );
        expect(result.verdict).toBe(row.passes ? "accepted" : "flagged");
      }
      expect(newRequests).toBe(0);
      await expect(panel.locator(".ref-rule a")).toHaveCount(2);
      const code = await panel
        .locator("a[download]")
        .evaluate(async (link) => (await fetch(link.href)).text());
      expect(code).toContain("def invoice_xml");
    },
  );
}

test("the model citation example rejects a genuine receipt for another order and a changed quote", async ({
  page,
}) => {
  for (const [prefix, expected] of [
    ["", /Rejected/],
    ["/de", /Abgelehnt/],
  ]) {
    await page.goto(prefix + "/work/paper-trail/#citation-check");
    const state = page.locator("#pt-check-status");
    await page.locator('[data-sample="other"]').click();
    await expect(state).toContainText(expected);
    await expect(state).toContainText("PO-1041");
    await expect(page.locator("#pt-check-id")).toHaveText("GR-117");
    await page.locator('[data-sample="altered"]').click();
    await expect(state).toContainText(expected);
    await expect(page.locator("#pt-check-quote")).toContainText("14 units");
    await expect(state).toHaveAttribute("data-verified", "false");
    await page.locator('[data-sample="exact"]').click();
    await expect(state).toHaveAttribute("data-verified", "true");
    await expect(page.locator("#pt-check-quote")).toContainText("12 units");
    await expect(page.locator("#pt-check-id")).toHaveText("GR-118");
  }
});

test("narrow phones can read the country and citation controls at 200% text size", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  for (const prefix of ["", "/de"]) {
    await page.goto(prefix + "/work/paper-trail/#reference-check");
    await page.addStyleTag({ content: "html {font-size:200% !important}" });
    await page.locator(".ref-exceptions summary").click();
    for (const selector of ["#reference-check", "#citation-check"]) {
      const overflow = await page
        .locator(selector)
        .evaluate((node) => node.scrollWidth - node.clientWidth);
      expect(overflow, prefix + selector).toBeLessThanOrEqual(1);
    }
  }
});
