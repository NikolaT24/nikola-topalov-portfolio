import { test, expect } from "./fixture.mjs";

test("the engineering map follows a route from a topic to its evidence", async ({
  page,
}) => {
  await page.goto("/#map");
  const map = page.locator("#map");
  await map
    .getByRole("button", { name: "Data structures", exact: true })
    .click();
  const linked = map.getByRole("button", { name: "Linked lists", exact: true });
  await expect(linked).toHaveAttribute("aria-pressed", "true");
  await expect(map.locator("#concept-detail a")).toHaveAttribute(
    "href",
    "/engineering/structures/#cycle",
  );
  await linked.focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    map.getByRole("button", { name: "Traversal", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(map.locator("#concept-detail a")).toHaveAttribute(
    "href",
    "/engineering/structures/#versions",
  );
  await page.keyboard.press("End");
  await expect(
    map.getByRole("button", { name: "BST insertion", exact: true }),
  ).toBeFocused();
  await expect(map.locator("#concept-detail a")).toHaveAttribute(
    "href",
    "/engineering/structures/?shape=balanced&op=insert&key=5&step=4#tree",
  );
  await page.keyboard.press("ArrowDown");
  await expect(
    map.getByRole("button", { name: "Accessible forms", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    map.getByRole("button", { name: "Exact orientation", exact: true }),
  ).toBeFocused();
  await expect(map.locator("#concept-detail a")).toHaveAttribute(
    "href",
    "/engineering/precision/",
  );
});

test("UI route links to Swing, its implementation and the accessible web form", async ({
  page,
}) => {
  await page.goto("/?route=ui#map");
  const map = page.locator("#map");
  const route = map.getByRole("button", {
    name: "UI / Frameworks",
    exact: true,
  });
  const detail = map.locator("#concept-detail");
  await expect(route).toHaveAttribute("aria-pressed", "true");
  await expect(detail.getByRole("link")).toHaveAttribute(
    "href",
    "/work/procurement-workbench/#desktop-client",
  );
  const swing = map.getByRole("button", { name: "Java Swing", exact: true });
  await swing.focus();
  await page.keyboard.press("ArrowRight");
  await expect(detail.getByRole("link")).toHaveAttribute(
    "href",
    "/source/InvoiceReview.java",
  );
  await page.reload();
  await expect(detail.getByRole("heading")).toHaveText("Table models");
  await map
    .getByRole("button", { name: "Accessible forms", exact: true })
    .click();
  await detail.getByRole("link").click();
  await expect(page.getByLabel("Invoice quantity")).toBeVisible();
  await page.goBack();
  await expect(detail.getByRole("heading")).toHaveText("Accessible forms");
  await route.click();
  await expect(swing).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\?route=ui#map$/);
});

test("mobile visitors can open the complete diagram and return to one route", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/#map");
  const map = page.locator("#map");
  await expect(
    map.getByRole("button", { name: "REST APIs", exact: true }),
  ).toBeVisible();
  const toggle = map.getByRole("checkbox", { name: "Show full diagram" });
  await toggle.check();
  const target = map.getByRole("button", {
    name: "Retrieval evaluation",
    exact: true,
  });
  await target.click();
  await expect(map.locator("#concept-detail h3")).toHaveText(
    "Retrieval evaluation",
  );
  await expect(map.locator("#concept-detail a")).toHaveAttribute(
    "href",
    "/work/paper-trail/?compare=delivery-after#translation",
  );
  await toggle.uncheck();
  await expect(
    map.getByRole("button", { name: "REST APIs", exact: true }),
  ).toBeHidden();
  await expect(target).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await map.locator("#concept-detail a").click();
  await expect(
    page.locator('#translation [data-topic="delivery"][data-at-stage="after"]'),
  ).toBeVisible();
});

test("the speech route connects recording, alignment and pitch to the local demo", async ({
  page,
}) => {
  for (const [prefix, route, alignment, pitch] of [
    ["", "Speech processing", "Time alignment", "Pitch tracking"],
    ["/de", "Sprachsignalverarbeitung", "Zeitabgleich", "Tonhöhenverlauf"],
  ]) {
    await page.goto(prefix + "/#map");
    const map = page.locator("#map");
    const detail = map.locator("#concept-detail");
    const evidence = detail.getByRole("link");
    const studio = prefix + "/accentmirror/#studio";
    await map.getByRole("button", { name: route, exact: true }).click();
    await expect(detail.getByRole("heading")).toHaveText("AccentMirror");
    await expect(evidence).toHaveAttribute("href", studio);
    await map
      .getByRole("button", { name: "AccentMirror", exact: true })
      .focus();
    await page.keyboard.press("Home");
    await expect(detail.getByRole("heading")).toHaveText("Web Audio");
    await page.keyboard.press("ArrowRight");
    await expect(detail.getByRole("heading")).toHaveText(alignment);
    await expect(evidence).toHaveAttribute(
      "href",
      prefix + "/accentmirror/#alignment",
    );
    await page.keyboard.press("ArrowRight");
    await page.reload();
    await expect(detail.getByRole("heading")).toHaveText(pitch);
    await expect(evidence).toHaveAttribute(
      "href",
      prefix + "/accentmirror/#intonation",
    );
    await evidence.click();
    await expect(page.locator("#intonation:target")).toBeVisible();
    await page.locator('.voice-links a[href*="route=speech"]').click();
    await expect(map.locator('[data-route="speech"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(evidence).toHaveAttribute("href", studio);
    await evidence.click();
    await expect(page.locator("#studio:target #am-record")).toBeEnabled();
    await expect(page.locator("#am-sample")).toBeEnabled();
  }
});

test.describe("map with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });
  test("all seven routes still lead to project evidence", async ({ page }) => {
    await page.goto("/#map");
    const directory = page.locator(".atlas-directory");
    await expect(directory.getByRole("heading")).toHaveCount(7);
    await expect(
      directory.getByRole("link", { name: "AccentMirror", exact: true }),
    ).toHaveAttribute("href", "/accentmirror/#studio");
    await expect(
      directory.getByRole("link", { name: "Java Swing", exact: true }),
    ).toHaveAttribute("href", "/work/procurement-workbench/#desktop-client");
    await expect(
      directory.getByRole("link", { name: "Linked lists", exact: true }),
    ).toHaveAttribute("href", "/engineering/structures/#cycle");
    await expect(
      directory.getByRole("link", { name: "REST APIs", exact: true }),
    ).toHaveAttribute("href", "/work/procurement-workbench/#client-review");
  });
});
