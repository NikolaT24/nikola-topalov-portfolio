import { test, expect } from "./fixture.mjs";

for (const prefix of ["", "/de"]) {
  const language = prefix ? "de" : "en";
  test(`${language} first visit, portrait, filters and résumé`, async ({
    page,
  }) => {
    const scripts = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.endsWith(".js"))
        scripts.push(url.pathname.split("/js/").pop());
    });
    await page.goto(prefix + "/");
    await expect(page.locator("#about-toggle")).toBeVisible();
    if (!prefix) expect(scripts.sort()).toEqual(["home.js", "localize.js"]);
    await page.locator("#full-photograph").click();
    await expect(page.locator("#photograph-dialog")).toBeVisible();
    await page.locator("[data-close-photo]").click();
    await page.locator("#about-toggle").click();
    await expect(page.locator("#about-progress")).toHaveValue("100");
    await page.locator('[data-filter="data"]').click();
    await expect(page.locator("[data-work-row]:visible")).toHaveCount(2);
    await page.locator(".mast .nav-resume").click();
    await page.locator(".cv-inner .cv-switch").click();
    await expect(page.locator("#preview")).toBeVisible();
    await expect(page.locator(".cv-inner")).toBeHidden();
    const paper = page.locator("#preview .cv-paper img");
    await expect(paper).toHaveAttribute(
      "src",
      new RegExp("resume-" + language + "[.]svg"),
    );
    await paper.evaluate((image) => image.decode());
  });

  test(`${language} study links stay usable while a module stalls`, async ({
    page,
  }) => {
    const gate = Promise.withResolvers();
    const path = "**/js/engineering/home-client.js";
    await page.route(path, async (route) => {
      await gate.promise;
      await route.fallback();
    });
    try {
      const start = page.waitForRequest(path);
      await page.goto(prefix + "/#bench", { waitUntil: "domcontentloaded" });
      await start;
      const link = page.locator('[data-home-study="precision"]');
      await expect(link).toHaveAttribute(
        "href",
        prefix + "/engineering/precision/",
      );
      await expect(link).not.toHaveAttribute("inert", "");
      await link.focus();
      await expect(link).toBeFocused();
      await link.press("Enter");
      await expect(page).toHaveURL(prefix + "/engineering/precision/");
    } finally {
      gate.resolve();
    }
  });

  test(`${language} copy and manual email selection`, async ({ page }) => {
    await page.goto(prefix + "/#contact");
    const email = await page.locator(".mail-link").innerText();
    const copy = page.locator("[data-copy]");
    const status = page.locator("[data-copy-status]");
    for (const mode of ["missing", "blocked", "available"]) {
      await page.evaluate((mode) => {
        window.getSelection().removeAllRanges();
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value:
            mode === "missing"
              ? undefined
              : {
                  async writeText(value) {
                    if (mode === "blocked")
                      throw new DOMException(
                        "Permission denied",
                        "NotAllowedError",
                      );
                    window.copied = value;
                  },
                },
        });
      }, mode);
      await copy.click();
      if (mode === "available") {
        await expect(status).toHaveText(
          prefix ? "E-Mail-Adresse kopiert." : "Email address copied.",
        );
        expect(await page.evaluate(() => window.copied)).toBe(email);
      } else {
        await expect(status).toHaveText(
          prefix
            ? "E-Mail-Adresse zum Kopieren markiert."
            : "Email address selected for copying.",
        );
        expect(
          await page.evaluate(() => window.getSelection().toString()),
        ).toBe(email);
      }
    }
  });
}

test("unavailable entry script leaves real links and hides unbound tools", async ({
  page,
}) => {
  await page.route("**/js/home.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("[data-copy]")).toBeHidden();
  await expect(page.locator(".command-trigger")).toBeHidden();
  await expect(page.locator(".mail-link")).toBeVisible();
  await page.locator(".mast .nav-resume").click();
  await expect(page.locator(".cv-inner .cv-download")).toBeVisible();
});
