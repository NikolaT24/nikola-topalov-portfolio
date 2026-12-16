import { test, expect } from "./fixture.mjs";
import { analyzeDecision } from "../src/evidence/decision.ts";

test("a reviewer can reconcile €49, share the exact file and change the display format", async ({
  page,
}) => {
  await page.goto("/work/paper-trail/#decision");
  const chapter = page.locator("#decision");
  const state = chapter.locator("#decision-verdict");
  await expect(state).toHaveAttribute("data-state", "hold");
  await chapter.locator('#decision-paths button[data-mask="15"]').click();
  await expect(state).toHaveAttribute("data-state", "consistent");
  await expect(chapter.locator(".decision-amount")).toContainText("0.00");
  const link = chapter.locator("[data-decision-share]");
  await expect(link).toHaveAttribute("href", /evidence=15#decision$/);
  await page.goto(await link.getAttribute("href"));
  await expect(state).toHaveAttribute("data-state", "consistent");
  await chapter.locator("#decision-format").selectOption("de-DE");
  await expect(chapter.locator(".decision-amount")).toHaveText(/0,00\s*€/);
  await chapter.locator(".decision-map summary").click();
  await chapter.locator('.decision-map button[data-mask="0"]').click();
  await expect(state).toHaveAttribute("data-state", "review");
  await expect(
    chapter.locator('.decision-map [aria-pressed="true"]'),
  ).toHaveAttribute("data-mask", "0");
});

test("a failed counterfactual keeps the previous finding and offers a working retry", async ({
  page,
}) => {
  await page.goto("/work/paper-trail/#decision");
  const chapter = page.locator("#decision");
  await page.route(
    "**/api/v1/evidence/decision?mask=15",
    (route) => route.fulfill({ status: 503, body: "Unavailable" }),
    { times: 1 },
  );
  await chapter.locator('[data-bit="8"]').click();
  await expect(chapter.locator("#decision-retry")).toBeVisible();
  await expect(chapter.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "hold",
  );
  await expect(chapter.locator('[data-bit="8"]')).not.toBeChecked();
  await chapter.locator("#decision-retry").click();
  await expect(chapter.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "consistent",
  );
});

test("following an invoice citation preserves a pending credit decision", async ({
  page,
}) => {
  await page.goto("/work/paper-trail/?evidence=7#decision");
  const pending = page.waitForRequest("**/api/v1/evidence/decision?mask=15");
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route("**/api/v1/evidence/decision?mask=15", async (route) => {
    await gate;
    await route.fulfill({ json: analyzeDecision(15) });
  });
  try {
    await page.locator('#decision [data-bit="8"]').check();
    await pending;
    await page
      .locator('#decision-reading a[href="#decision-record-INV-204"]')
      .click();
    await expect(page).toHaveURL(/#decision-record-INV-204$/);
    await expect(page.locator('#decision [data-bit="8"]')).toBeChecked();
  } finally {
    release();
  }
  await expect(page.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "consistent",
  );
  await expect(page).toHaveURL(/evidence=15#decision-record-INV-204$/);
});

test("a failed Back navigation keeps the link aligned with the previous finding and can retry", async ({
  page,
}) => {
  await page.goto(
    "/work/paper-trail/?compare=payment-after&evidence=15#decision",
  );
  await page
    .locator('#decision-reading a[href="#decision-record-INV-204"]')
    .click();
  await page.locator('#decision [data-bit="8"]').uncheck();
  await expect(page).toHaveURL(/evidence=7#decision-record-INV-204$/);
  await page.route(
    "**/api/v1/evidence/decision?mask=15",
    (route) => route.fulfill({ status: 503, body: "Offline" }),
    { times: 1 },
  );
  await page.goBack();
  await expect(page.locator("#decision-retry")).toBeVisible();
  await expect(page).toHaveURL(/compare=payment-after&evidence=7#decision$/);
  await expect(page.locator("[data-decision-share]")).toHaveAttribute(
    "href",
    page.url(),
  );
  await expect(page.locator('#decision [data-bit="8"]')).not.toBeChecked();
  await page.locator("#decision-retry").click();
  await expect(page).toHaveURL(/compare=payment-after&evidence=15#decision$/);
  await expect(page.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "consistent",
  );
});

test("an incomplete decision response cannot partially replace the visible finding", async ({
  page,
}) => {
  await page.goto("/work/paper-trail/?evidence=7#decision");
  await page.route(
    "**/api/v1/evidence/decision?mask=15",
    (route) =>
      route.fulfill({
        json: { mask: 15, verdict: "consistent", alternatives: [] },
      }),
    { times: 1 },
  );
  // The rejected response can restore the old mask before check() returns.
  const credit = page.locator('#decision [data-bit="8"]');
  await expect(credit).not.toBeChecked();
  const response = page.waitForResponse("**/api/v1/evidence/decision?mask=15");
  await credit.click();
  expect(await (await response).json()).toEqual({
    mask: 15,
    verdict: "consistent",
    alternatives: [],
  });
  await expect(page.locator("#decision-retry")).toBeVisible();
  await expect(page.locator("#decision-reading")).toHaveAttribute(
    "data-state",
    "hold",
  );
  await expect(page.locator('#decision [data-bit="8"]')).not.toBeChecked();
  await expect(page).toHaveURL(/evidence=7#decision$/);
  await page.locator("#decision-retry").click();
  await expect(page.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "consistent",
  );
  await expect(credit).toBeChecked();
  await expect(page).toHaveURL(/evidence=15#decision$/);
});

test("ambiguous evidence links fall back to the original case and reload uses the page's format", async ({
  page,
}) => {
  await page.goto("/de/work/paper-trail/?evidence=15&evidence=0#decision");
  const chapter = page.locator("#decision");
  await expect(chapter.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "hold",
  );
  await expect(chapter.locator("[data-bit]:checked")).toHaveCount(3);
  await expect(chapter.locator("[data-decision-share]")).toHaveAttribute(
    "href",
    /\?evidence=7#decision$/,
  );
  await chapter.locator("#decision-format").selectOption("en-GB");
  await chapter.locator('[data-bit="8"]').check();
  await expect(page).toHaveURL(/\?evidence=15#decision$/);
  await page.reload();
  await expect(chapter.locator("#decision-format")).toHaveValue("de-DE");
  await expect(chapter.locator(".decision-amount")).toHaveText(/0,00\s*€/);
  await expect(chapter.locator("[data-bit]:checked")).toHaveCount(4);
});

test("the first suggested change works while reading a shared file offline", async ({
  page,
}) => {
  const calls = [];
  await page.route("**/api/v1/evidence/decision?mask=*", async (route) => {
    const mask = new URL(route.request().url()).searchParams.get("mask");
    calls.push(mask);
    await route.fulfill({ status: 503, body: "Offline" });
  });
  await page.goto("/work/paper-trail/?evidence=7#decision");
  const chapter = page.locator("#decision");
  await expect(chapter.locator('[data-bit="8"]')).toBeEnabled();
  await expect(chapter.locator("#decision-verdict")).toHaveAttribute(
    "data-state",
    "hold",
  );
  await chapter.locator('#decision-paths button[data-mask="15"]').click();
  await expect(chapter.locator("#decision-retry")).toBeVisible();
  expect(calls).toEqual(["15"]);
});

for (const language of ["en", "de"]) {
  test(`${language}: every evidence cell selects its case and both currency formats work`, async ({
    page,
  }) => {
    await page.goto(
      `${language === "de" ? "/de" : ""}/work/paper-trail/#decision`,
    );
    const chapter = page.locator("#decision");
    const map = chapter.locator(".decision-map");
    await map.locator("summary").click();
    for (let mask = 0; mask < 16; mask++) {
      const button = map.locator(`button[data-mask="${mask}"]`);
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(chapter.locator("#decision-verdict")).toHaveAttribute(
        "data-state",
        analyzeDecision(mask).verdict,
      );
      await expect(chapter.locator("[data-decision-share]")).toHaveAttribute(
        "href",
        new RegExp(`evidence=${mask}#decision$`),
      );
      const checked = await chapter
        .locator("[data-bit]:checked")
        .evaluateAll((fields) =>
          fields.reduce((bits, field) => bits | Number(field.dataset.bit), 0),
        );
      expect(checked).toBe(mask);
    }
    for (const locale of ["en-GB", "de-DE"]) {
      await chapter.locator("#decision-format").selectOption(locale);
      const mismatch = await chapter
        .locator("[data-minor]")
        .evaluateAll((fields, format) => {
          const euros = new Intl.NumberFormat(format, {
            style: "currency",
            currency: "EUR",
          });
          return fields
            .filter(
              (field) =>
                field.textContent !==
                euros.format(Number(field.dataset.minor) / 100),
            )
            .map((field) => field.textContent);
        }, locale);
      expect(mismatch).toEqual([]);
    }
  });
}
