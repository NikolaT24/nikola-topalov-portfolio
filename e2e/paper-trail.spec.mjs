import { expect, test } from "./fixture.mjs";

const desk = "/work/paper-trail/";

test("the signed receipt changes the finding only when available", async ({
  page,
}) => {
  await page.goto(desk);
  const verdict = page.locator("#pt-verdict");
  const cites = page.locator("#pt-citations a");
  const omit = page.getByLabel("Withhold the signed receipt");
  const reason = page.locator('[data-source="GR-118"] [data-source-reason]');
  await expect(verdict).toHaveAttribute("data-status", "supported");
  await expect(cites).toHaveText(["INV-204", "GR-118"]);
  await page.getByRole("radio", { name: /Before receipt/ }).check();
  await expect(reason).toHaveText("Outside cutoff");
  await expect(verdict).toHaveAttribute("data-status", "insufficient");
  await expect(cites).toHaveCount(0);
  await expect(omit).toBeDisabled();
  await page.getByRole("radio", { name: /After receipt/ }).check();
  await expect(verdict).toHaveAttribute("data-status", "supported");
  await omit.check();
  await expect(reason).toHaveText("Withheld");
  await expect(cites).toHaveCount(0);
  await omit.uncheck();
  await expect(cites).toHaveText(["INV-204", "GR-118"]);
  await cites.filter({ hasText: "GR-118" }).click();
  await expect(page.locator("#source-GR-118")).toHaveJSProperty("open", true);
});

test("a blank draft replays the last completed question against the new cutoff", async ({
  page,
}) => {
  await page.goto(desk);
  const query = page.locator("#pt-input");
  const question = "Did the two extra items arrive?";
  await query.fill(question);
  await query.press("Enter");
  await expect(page.locator("#pt-current")).toHaveText(question);
  await expect(page.locator("#pt-citations a")).toHaveText([
    "INV-204",
    "GR-118",
  ]);
  await query.fill("   ");
  await page.getByRole("radio", { name: /Before receipt/ }).check();
  await expect(query).toHaveValue(question);
  await expect(page.locator("#pt-verdict")).toHaveAttribute(
    "data-status",
    "insufficient",
  );
  await expect(page.locator("#pt-citations a")).toHaveCount(0);
  await expect(page.locator("#source-GR-118")).toBeHidden();
  await expect(page.locator("#pt-prompt")).not.toContainText("GR-118");
  await query.fill("");
  await page.getByRole("radio", { name: /After receipt/ }).check();
  await expect(query).toHaveValue(question);
  await expect(page.locator("#pt-citations a")).toHaveText([
    "INV-204",
    "GR-118",
  ]);
});

test("a failed replay restores the filters for the visible ledger", async ({
  page,
}) => {
  await page.goto(desk);
  const omit = page.getByLabel("Withhold the signed receipt");
  const before = page.getByRole("radio", { name: /Before receipt/ });
  const reason = page.locator('[data-source="GR-118"] [data-source-reason]');
  await omit.check();
  await expect(reason).toHaveText("Withheld");
  await page.route(
    "**/api/v1/evidence/retrieve",
    (route) => route.fulfill({ status: 503, body: "Unavailable" }),
    { times: 1 },
  );
  await before.click();
  await expect(page.locator("#pt-message")).toContainText("The request failed");
  await expect(
    page.getByRole("radio", { name: /After receipt/ }),
  ).toBeChecked();
  await expect(omit).toBeEnabled();
  await expect(omit).toBeChecked();
  await expect(reason).toHaveText("Withheld");
  await expect(page.locator("#pt-citations a")).toHaveCount(0);
  await before.check();
  await expect(reason).toHaveText("Outside cutoff");
  await expect(omit).toBeDisabled();
});

test("a typed question can retrieve matching words without earning a citation", async ({
  page,
}) => {
  await page.goto(desk);
  await page.getByRole("radio", { name: "Keyword", exact: true }).check();
  const query = page.getByRole("textbox", {
    name: "Investigate another question",
  });
  await query.fill("Who signed the insurance agreement?");
  await query.press("Enter");
  await expect(page.locator("#pt-current")).toHaveText(
    "Who signed the insurance agreement?",
  );
  await expect(page.locator("#pt-top-list a")).toHaveText(["GR-117", "GR-118"]);
  await expect(page.locator("#pt-verdict")).toHaveAttribute(
    "data-status",
    "insufficient",
  );
  await expect(page.locator("#pt-citations a")).toHaveCount(0);
  await query.fill("quasar");
  await query.press("Enter");
  await expect(page.locator("#pt-no-matches")).toBeVisible();
  await expect(page.locator("#pt-top-list a")).toHaveCount(0);
});

test("English and German presets update the finding in the selected language", async ({
  page,
}) => {
  for (const [locale, question, status] of [
    ["en", "Has the supplier been paid?", "Insufficient evidence"],
    ["de", "Wurde der Lieferant bezahlt?", "Belege reichen nicht aus"],
  ]) {
    await page.goto(locale === "en" ? desk : "/de" + desk);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("#pt-verdict")).toHaveAttribute(
      "data-status",
      "supported",
    );
    await page.locator('[data-preset="payment"]').click();
    await expect(page.locator("#pt-current")).toHaveText(question);
    await expect(page.locator("#pt-status")).toHaveText(status);
    await expect(page.locator("#pt-citations a")).toHaveCount(0);
  }
});

test("the comparison retains the cutoff across locales and replays the chosen question verbatim", async ({
  page,
}) => {
  await page.goto(desk + "#translation");
  const section = page.locator("#translation");
  await section.getByRole("radio", { name: "Delivery" }).check();
  await section.getByRole("radio", { name: "10:00 UTC" }).check();
  await expect(page).toHaveURL(/compare=delivery-before#translation$/);
  await page.locator(".language-menu summary").click();
  await page.locator('.language-options a[hreflang="de"]').click();
  await expect(section.getByRole("radio", { name: "Lieferung" })).toBeChecked();
  const active = section.locator(".compare-block:visible");
  await expect(active.locator('[data-status="insufficient"]')).toHaveCount(4);
  await section.getByRole("radio", { name: "11:15 UTC" }).check();
  await expect(active.locator('[data-status="supported"]')).toHaveCount(4);
  await active.getByRole("button", { name: /^EN · Hybridsuche/ }).click();
  await expect(page.locator("#pt-current")).toHaveText(
    "Were the two extra units delivered?",
  );
  await expect(page.locator("#pt-current")).toHaveAttribute("lang", "en");
  await expect(page.locator("#pt-citations a")).toHaveText([
    "INV-204",
    "GR-118",
  ]);
  await expect(page.locator("#pt-answer")).toContainText("Rechnung");

  await page.reload();
  await expect(page.locator("#pt-current")).toHaveText(
    "Were the two extra units delivered?",
  );
  await expect(page.locator("#pt-current")).toHaveAttribute("lang", "en");
  await page.locator('[data-preset="payment"]').click();
  await expect(page.locator("#pt-current")).toHaveText(
    "Wurde der Lieferant bezahlt?",
  );
  await expect(page).toHaveURL(/compare=payment-after&replay=de-hybrid#demo$/);
  await page.reload();
  await expect(page.locator("#pt-current")).toHaveText(
    "Wurde der Lieferant bezahlt?",
  );
  await page.locator("#pt-input").fill("My custom search");
  await page.locator("#pt-input").press("Enter");
  await expect(page.locator("#pt-current")).toHaveText("My custom search");
  await expect(page).not.toHaveURL(/replay=|custom/i);
});

test("the receipt stays withheld on a refresh or language change, and can be restored", async ({
  page,
}) => {
  await page.goto(desk + "?compare=delivery-after&replay=de-hybrid#demo");
  const omit = page.locator('[name="omit"]');
  await omit.check();
  await expect(page).toHaveURL(/replay=de-hybrid-withheld#demo$/);
  await page.reload();
  for (const locale of ["en", "de"]) {
    if (locale === "de") {
      await page.locator(".language-menu summary").click();
      await page.locator('.language-options a[hreflang="de"]').click();
    }
    await expect(omit).toBeChecked();
    await expect(page.locator("#pt-verdict")).toHaveAttribute(
      "data-status",
      "insufficient",
    );
    await expect(page.locator("#pt-current")).toHaveText(
      "Wurden die zwei zusätzlichen Stück geliefert?",
    );
    await expect(page.locator("#pt-citations a")).toHaveCount(0);
    await expect(page.locator("#pt-prompt")).not.toContainText("GR-118");
    await expect(page.locator("#pt-count")).toHaveText("5");
  }
  await omit.uncheck();
  await expect(page).toHaveURL(/replay=de-hybrid#demo$/);
  await expect(page.locator("#pt-citations a")).toHaveText([
    "INV-204",
    "GR-118",
  ]);
});

test("switching file index languages stays with the selected project", async ({
  page,
}) => {
  await page.goto("/files/#paper-trail");
  for (const locale of ["de", "en"]) {
    await page.locator(".language-menu summary").click();
    await page.locator(`.language-options a[hreflang="${locale}"]`).click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === (locale === "de" ? "/de/files/" : "/files/") &&
        url.hash === "#paper-trail",
    );
    await expect(page.locator("#paper-trail-title")).toBeInViewport();
  }
});

test("an invoice link keeps its question, cutoff and open document on reload and language switch", async ({
  page,
}) => {
  await page.goto(desk + "#translation");
  await page.getByRole("radio", { name: "10:00 UTC", exact: true }).check();
  await page.getByRole("button", { name: /^DE · Hybrid/ }).click();
  await page
    .locator("#pt-citations")
    .getByRole("link", { name: "INV-204" })
    .click();
  await expect(page).toHaveURL(/#source-INV-204$/);
  const checkLink = async () => {
    await expect(page.locator("#pt-current")).toHaveText(
      "Warum ist die Rechnung 49 € höher als die Bestellung?",
    );
    await expect(page.locator("#pt-time")).toHaveText("10:00 UTC");
    await expect(page.locator("#source-INV-204")).toHaveJSProperty(
      "open",
      true,
    );
    await expect(page.locator("#source-INV-204")).toBeInViewport();
    await expect(page.locator("#source-GR-118")).toBeHidden();
  };
  await checkLink();
  await page.reload();
  await checkLink();
  await page.locator(".language-menu summary").click();
  await page.locator('.language-options a[hreflang="de"]').click();
  await checkLink();
  await expect(page.locator("#pt-answer")).toContainText(
    "Bestellt wurden 12 Stück",
  );
});

test("a narrow ledger keeps the unavailable reason clear of the record ID", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(
    "/de" + desk + "?compare=variance-before&replay=de-hybrid#source-INV-204",
  );
  const unavailable = page.locator(".pt-unavailable:visible");
  const id = await unavailable.locator(".pt-record-id").boundingBox();
  const reason = await unavailable
    .locator("[data-source-reason]")
    .boundingBox();
  expect(id.x + id.width).toBeLessThan(reason.x);
  const draft = page.locator("#pt-input");
  await draft.fill("A".repeat(300));
  await draft.press("Enter");
  await expect(page.locator("#pt-current")).toHaveText("A".repeat(300));
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("browsing another comparison keeps the investigation on refresh, Back and Forward", async ({
  page,
}) => {
  await page.goto(
    desk + "?compare=delivery-after&replay=de-hybrid-withheld#translation",
  );
  const table = page.locator("#translation");
  await table.getByRole("radio", { name: "Payment" }).check();
  await table.getByRole("radio", { name: "10:00 UTC" }).check();
  await page.reload();
  await expect(page.locator('[name="omit"]')).toBeChecked();
  await expect(table.getByRole("radio", { name: "10:00 UTC" })).toBeChecked();
  await expect(table.getByRole("radio", { name: "Payment" })).toBeChecked();
  const question = page.locator("#pt-current");
  await expect(question).toHaveText(
    "Wurden die zwei zusätzlichen Stück geliefert?",
  );
  await table.getByRole("button", { name: /EN · Hybrid/ }).click();
  await expect(question).toHaveText("Has the supplier been paid?");
  await page.goBack();
  await expect(question).toHaveText(
    "Wurden die zwei zusätzlichen Stück geliefert?",
  );
  await expect(page.locator('[name="omit"]')).toBeChecked();
  await page.goForward();
  await expect(question).toHaveText("Has the supplier been paid?");
  await expect(page.locator('[name="omit"]')).toBeDisabled();
});

test("Back from the first replay restores the original question", async ({
  page,
}) => {
  await page.goto(desk + "#translation");
  await page
    .locator("#translation")
    .getByRole("button", { name: /DE · Hybrid/ })
    .click();
  await expect(page.locator("#pt-current")).toContainText("Rechnung");
  await page.goBack();
  await expect(page.locator("#pt-current")).toHaveText(
    "Were the two extra units delivered?",
  );
  await expect(page.locator("#pt-citations a")).toHaveText([
    "INV-204",
    "GR-118",
  ]);
});

test("incomplete responses cannot leave half of a new result on screen", async ({
  page,
}) => {
  await page.goto(desk + "#demo");
  await page.route(
    "**/api/v1/evidence/retrieve",
    (route) =>
      route.fulfill({ json: { status: "supported", answer: "Incomplete" } }),
    { times: 1 },
  );
  await page.locator('[data-preset="payment"]').click();
  await expect(page.locator("#pt-message")).toContainText("The request failed");
  await expect(page.locator("#pt-current")).toHaveText(
    "Were the two extra units delivered?",
  );
  await expect(page.locator("#pt-citations a")).toHaveText([
    "INV-204",
    "GR-118",
  ]);
  await page.locator('[data-preset="payment"]').click();
  await expect(page.locator("#pt-current")).toHaveText(
    "Has the supplier been paid?",
  );
});

test("Back can restore a local custom search without putting the text in the shared URL", async ({
  page,
}) => {
  await page.goto(desk + "#demo");
  const input = page.locator("#pt-input");
  const question = "Did we receive all 14 units?";
  await input.fill(question);
  await input.press("Enter");
  await expect(page.locator("#pt-current")).toHaveText(question);
  await page.locator(".pt-compare-link").click();
  await page
    .locator("#translation")
    .getByRole("button", { name: /DE · Hybrid/ })
    .click();
  await expect(page.locator("#pt-current")).toContainText("Rechnung");
  await page.goBack();
  await expect(page.locator("#pt-current")).toHaveText(question);
  await expect(input).toHaveValue(question);
  await expect(page).not.toHaveURL(/receive|units|replay=|finding=/);
  await page.reload();
  await expect(page.locator("#pt-current")).toHaveText(
    "Were the two extra units delivered?",
  );
});
