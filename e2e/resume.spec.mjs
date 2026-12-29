import { test, expect } from "./fixture.mjs";

for (const reducedMotion of ["reduce", "no-preference"]) {
  test(`the first tap after entering the résumé opens the preview (motion preference: ${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/#profile");
    await page.getByRole("link", { name: "Read résumé", exact: true }).click();
    await page.locator(".cv-inner .cv-switch").click();
    await expect(page.locator("#preview")).toBeVisible();
    await expect(page).toHaveURL(/\/resume\/#preview$/);
  });
}

for (const language of ["en", "de"]) {
  test(
    language +
      " mobile résumé can be previewed, enlarged and saved without a PDF viewer",
    async ({ page }) => {
      const prefix = language === "en" ? "" : "/de";
      await page.setViewportSize({ width: 320, height: 720 });
      await page.goto(prefix + "/linkedin/");
      const file = await page.locator(".links .pdf").getAttribute("href");
      await page.locator(".links .resume").click();
      await expect(page.locator(".cv-inner .cv-download")).toHaveAttribute(
        "href",
        file,
      );
      await page.locator(".cv-inner .cv-switch").click();
      const preview = page.locator("#preview");
      await expect(preview).toBeVisible();
      await expect(page.locator(".cv-inner")).toBeHidden();
      await expect(preview.locator("img")).toHaveAttribute(
        "src",
        new RegExp("/media/resume-" + language + "[.]svg"),
      );
      await preview.locator("img").evaluate((image) => image.decode());
      await preview.locator("#zoom-page").check();
      expect(
        await preview
          .locator(".cv-paper")
          .evaluate((el) => el.scrollWidth > el.clientWidth),
      ).toBe(true);
      await expect(preview.locator(".cv-page a")).toHaveCount(14);
      for (const path of [
        "/accentmirror/",
        "/work/parallax/#experiment",
        "/work/keyframe/#experiment",
      ]) {
        const href = prefix + path;
        await expect(preview.locator(`.cv-page a[href="${href}"]`)).toHaveCount(
          1,
        );
        await expect(page.locator(`.cv-main a[href="${href}"]`)).toHaveCount(1);
      }
      const directory = preview.locator(".cv-directory");
      await directory.locator("summary").click();
      const links = directory.getByRole("link");
      await expect(links).toHaveCount(14);
      expect(
        await links.evaluateAll((items) =>
          items.every((link) => link.getBoundingClientRect().height >= 44),
        ),
      ).toBe(true);
      await directory.locator("summary").click();
      const save = preview.locator(".cv-download");
      await expect(save).toHaveAttribute("href", file);
      const download = page.waitForEvent("download");
      await save.click();
      expect((await download).suggestedFilename()).toBe(
        file.split("?")[0].split("/").pop(),
      );
      await expect(preview.locator(".cv-save-tools")).toBeVisible();
      await preview.locator(".cv-switch").click();
      await expect(page.locator(".cv-inner")).toBeVisible();
      await expect(preview).toBeHidden();
    },
  );
}

test("the résumé can be read as enlarged text on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/#profile");
  await page.getByRole("link", { name: "Read résumé", exact: true }).click();
  await expect(page).toHaveURL(/\/resume\/$/);
  const document = page.locator("main.cv-sheet");
  await expect(
    document.getByRole("heading", { name: "Nikola Topalov" }),
  ).toBeVisible();
  await expect(
    document.getByRole("heading", { name: "Editorial Board Member" }),
  ).toBeVisible();
  await expect(
    document.getByRole("link", { name: "Download résumé (PDF)" }),
  ).toHaveAttribute(
    "href",
    /^\/downloads\/Nikola-Topalov-Resume\.pdf\?v=[0-9a-f]{12}$/,
  );
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expect(
    document.getByRole("link", { name: "Eventy", exact: true }),
  ).toBeVisible();
  expect(
    await document.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("the keyboard command opens the readable résumé from a project", async ({
  page,
}) => {
  await page.goto("/work/eventy/");
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox");
  await search.fill("resume");
  await expect(
    page.getByRole("option", { name: /view résumé/i }),
  ).toHaveAttribute("aria-selected", "true");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/resume\/$/);
  await expect(
    page.getByRole("heading", { name: "Nikola Topalov" }),
  ).toBeVisible();
});
