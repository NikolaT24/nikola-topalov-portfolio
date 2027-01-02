import { test, expect } from "./fixture.mjs";
for (const locale of ["", "/de"]) {
  const path = locale + "/work/keyframe/";
  test(
    "Keyframe paired runs, boundary and pinned readers " + path,
    async ({ page }) => {
      await page.goto(path + "#experiment");
      const tick = page.locator("#kf-cut");
      const status = page.locator("#kf-stat");
      await expect(tick).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const scale = page.locator(".kf-scale").first();
      const labelHeights = await scale
        .locator("span")
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().height),
        );
      expect(labelHeights).toHaveLength(11);
      expect(new Set(labelHeights).size).toBe(1);
      await expect(status).toContainText(locale ? "3.096" : "3,096");
      await expect(page.locator(".kf-version")).toHaveText([
        "v2",
        "v2",
        "v2",
        "v2",
        "v2",
        "v1",
      ]);
      await page.locator("#kf-bound").click();
      await expect(tick).toHaveValue("7");
      await expect(page.locator('[data-pass="false"]')).toHaveCount(0);
      await page.locator("#kf-bound").click();
      await expect(tick).toHaveValue("6");
      await expect(page.locator(".kf-run")).toHaveCount(2);
      await page.locator('[data-mode="read"]').click();
      await expect(page.locator(".kf-run")).toHaveCount(1);
      await tick.press("Home");
      await expect(page.locator('[data-old="true"]')).toHaveCount(3);
      await tick.press("End");
      for (const mode of ["env", "subpath"]) {
        await page.locator('[data-mode="' + mode + '"]').click();
        await expect(page.locator('[data-old="true"]')).toHaveCount(1);
        await expect(page.locator("#kf-limit")).toContainText(
          locale ? "Kein" : "No finite",
        );
        await page.locator("#kf-bound").click();
        await expect(page.locator("#kf-rollout")).toBeChecked();
        await expect(page.locator('[data-old="true"]')).toHaveCount(0);
        await page.locator("#kf-rollout").uncheck();
        await expect(page.locator('[data-old="true"]')).toHaveCount(1);
      }
      await page.locator("#kf-reset").click();
      await expect(tick).toHaveValue("4");
      await expect(
        page.locator("#kf-modes [aria-pressed=true]"),
      ).toHaveAttribute("data-mode", "poll");
      await expect(page.locator("#kf-cli")).toHaveText("node cli.mjs poll 4");
    },
  );
  test(
    "Keyframe handles small screens and invalid links " + path,
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 680 });
      await page.goto(path + "?cut=10&cut=0&mode=env");
      await expect(page.locator("#kf-message")).toBeVisible();
      await expect(page.locator("#kf-cut")).toHaveValue("4");
      await page.locator('[data-mode="subpath"]').click();
      await expect(page.locator("#kf-message")).toBeHidden();
      await page.locator(".kf-under summary").click();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(320);
      await expect(page.locator("#kf-link")).toHaveAttribute(
        "href",
        /mode=subpath&cut=4&rollout=0#experiment$/,
      );
      await page.reload();
      await expect(
        page.locator("#kf-modes [aria-pressed=true]"),
      ).toHaveAttribute("data-mode", "subpath");
    },
  );
}
test("a shared Keyframe run keeps its inputs when switching languages", async ({
  page,
}) => {
  await page.goto("/work/keyframe/?mode=env&cut=6&rollout=1#experiment");
  await expect(page.locator("#kf-rollout")).toBeChecked();
  await page.locator(".language-menu summary").click();
  await page.locator('.language-menu [hreflang="de"]').click();
  await expect(page.locator("#kf-cut")).toHaveValue("6");
  await expect(page.locator("#kf-rollout")).toBeChecked();
  await expect(page.locator("#kf-stat")).toContainText("Bei Takt 6");
  await expect(page.locator("#kf-cli")).toHaveText(
    "node cli.mjs env 6 --rollout",
  );
});
test.describe("printed Keyframe example", () => {
  test.use({ javaScriptEnabled: false });
  test("witness and cluster observations need no scripts", async ({ page }) => {
    await page.goto("/work/keyframe/");
    await expect(page.locator("#kf-controls")).toBeHidden();
    await expect(page.locator("#kf-bound")).toBeHidden();
    await expect(page.locator(".kf-run")).toHaveCount(2);
    await expect(page.locator(".kf-observations tbody tr")).toHaveCount(4);
    await page.locator('a[href="#authentication"]').click();
    await expect(page.locator("#authentication dd")).toHaveText([
      "5 / 24",
      "0 / 24",
    ]);
    await expect(page.locator("#authentication tbody tr")).toHaveCount(4);
  });
});
