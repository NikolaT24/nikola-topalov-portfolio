import { test, expect } from "./fixture.mjs";
for (const prefix of ["", "/de"]) {
  const path = prefix + "/work/parallax/";
  test(
    "Parallax respects a tied boundary, checks all orders and shares the selected timeline " +
      path,
    async ({ page }) => {
      await page.goto(path + "?utm=keep#experiment");
      await expect(page.locator("main")).toHaveCSS(
        "background-color",
        "rgb(250, 249, 252)",
      );
      await expect(page.locator(".px-review h2")).toHaveCSS(
        "color",
        "rgb(36, 35, 55)",
      );
      const start = page.locator("#px-range");
      const count = page.locator("#px-count");
      await expect(count).toHaveText("0 / 6");
      await expect(page.locator("#px-order")).toHaveText("B → W → A");
      await start.press("ArrowLeft");
      await expect(start).toHaveValue("2");
      await expect(count).toHaveText("0 / 6");
      await start.press("ArrowLeft");
      await expect(count).toHaveText("1 / 6");
      await page.locator("#px-primary").click();
      await expect(count).toHaveText("2 / 6");
      await expect(page.locator("#px-share")).toHaveAttribute(
        "href",
        /\?start=1&mode=primary#experiment$/,
      );
      await expect(page.locator("#px-report")).not.toHaveValue(/utm=/);
      await page.reload();
      await expect(count).toHaveText("2 / 6");
      await page.locator("#px-unwritten").click();
      await expect(page.locator("#px-order")).toHaveText("—");
      await page.locator("#px-reset").click();
      await expect(count).toHaveText("0 / 6");
      await expect(start).toHaveValue("3");
    },
  );
  test(
    "Parallax rejects ambiguous inputs, keeps private notes local and works at 320px " +
      path,
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 710 });
      await page.goto(path + "?mode=primary&mode=local#experiment");
      await expect(page.locator("#px-invalid")).toBeVisible();
      await expect(page.locator("#px-range")).toHaveValue("3");
      const editor = page.locator("#px-editor");
      const verdict = page.locator("#px-diagnosis");
      await page.locator("#px-check").click();
      await expect(verdict).toContainText("A → B");
      const example = await editor.inputValue();
      for (const field of ['"initial": 1e-500', '"initial": 1, "initial": 0']) {
        await editor.fill(example.replace('"initial": 0', field));
        await page.locator("#px-check").click();
        await expect(verdict).toContainText(prefix ? "Ungültige" : "Invalid");
      }
      await editor.fill('{"initial":1,"ops":[],"private":"privateNote"}');
      await expect(verdict).toBeEmpty();
      await page.locator("#px-check").click();
      await expect(verdict).toContainText(prefix ? "Ungültige" : "Invalid");
      await page.locator("#px-overlap").click();
      await expect(page.locator("#px-invalid")).toBeHidden();
      await expect(page.locator("#px-report")).not.toHaveValue(/privateNote/);
      await expect(editor).toHaveValue(/privateNote/);
      await page.locator("#px-load").click();
      await page.locator("#px-check").click();
      await expect(verdict).toContainText("B → W → A");
      await page.locator(".px-lab summary").click();
      await expect(page.locator(".px-orders [data-ok=true]")).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);
    },
  );
  test(
    "Tree keys are checked before decimal rounding " + prefix,
    async ({ page }) => {
      await page.goto(prefix + "/engineering/structures/");
      const field = page.locator("#ds-target");
      const form = page.locator("#ds-tree-form");
      for (const raw of ["10.0000000000000001", "1e-500"]) {
        await field.fill(raw);
        await form.locator("button[type=submit]").click();
        expect(await field.evaluate((e) => e.validity.valid)).toBe(false);
      }
      await field.fill("19");
      expect(await field.evaluate((e) => e.validity.valid)).toBe(true);
    },
  );
}
