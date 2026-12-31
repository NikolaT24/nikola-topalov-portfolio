import { test, expect } from "./fixture.mjs";

for (const [path, résumé] of [
  ["/", "View résumé"],
  ["/de/", "Lebenslauf ansehen"],
]) {
  test(`${path} search finds CV and project technologies even with a held shortcut`, async ({
    page,
  }) => {
    await page.goto(path);
    const search = page.locator("#palette-input");
    const opener = page.locator(".mast .nav-resume");
    await opener.focus();
    await page.keyboard.down("Control");
    await page.keyboard.down("k");
    await expect(search).toBeFocused();
    await page.keyboard.down("k");
    await page.keyboard.up("k");
    await page.keyboard.up("Control");
    await expect(search).toBeFocused();
    for (const [query, expected] of [
      ["CV", résumé],
      ["microphone", "AccentMirror"],
      ["Mikrofon", "AccentMirror"],
      ["C++", "Eventy"],
      ["Java Maven", "Geometry Engine"],
      ["PCA Python", "Data Mining Suite"],
      ["Python DBSCAN", "Data Mining Suite"],
      ["pandas K-means", "Data Mining Suite"],
    ]) {
      await search.fill(query);
      await expect(
        page.locator("#palette-list").getByRole("option", { selected: true }),
      ).toContainText(expected);
    }
    await search.fill("no matching project");
    await expect(search).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#palette-list")).toBeHidden();
    await search.press("Escape");
    await expect(page.locator("#palette")).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test("Escape cancels a palette request before its module arrives", async ({
  page,
}) => {
  await page.goto("/");
  const module = "**/js/dialogs.js";
  const gate = Promise.withResolvers();
  // Keep the handler registered until fallback reaches the context route
  // used by the in-process Worker. The resolved gate lets retries through.
  await page.route(module, async (route) => {
    await gate.promise;
    await route.fallback();
  });
  const requested = page.waitForRequest(module);
  await page.keyboard.press("Control+k");
  const url = (await requested).url();
  await page.keyboard.press("Escape");
  gate.resolve();
  // Wait for that same browser module to finish, without a timing assumption.
  await page.evaluate(async (url) => {
    await import(url);
  }, url);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(page.locator("#palette-input")).toBeFocused();
});

test("an interrupted terminal download offers localized recovery", async ({
  page,
}) => {
  await page.route("**/js/dialogs.js", (route) => route.abort(), { times: 1 });
  await page.goto("/de/");
  const trigger = page.locator('[data-open="terminal"]');
  await trigger.click();
  const notice = page.getByRole("dialog", { name: /nicht geladen/ });
  await expect(notice.getByRole("button", { name: "Schließen" })).toBeFocused();
  await expect(
    notice.getByRole("button", { name: "Seite neu laden" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(notice).toBeHidden();
  await page.locator(".mast .nav-resume").click();
  await expect(page).toHaveURL(/\/de\/resume\/$/);
});

test("German search is ready at DOMContentLoaded", async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "k",
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      { once: true },
    );
  });
  await page.goto("/de/");
  const search = page.locator("#palette-input");
  await expect(search).toBeFocused();
  await search.fill("CV");
  await expect(page.getByRole("option", { selected: true })).toContainText(
    "Lebenslauf ansehen",
  );
});

test("terminal history keeps an unsubmitted command at either end", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-open="terminal"]').click();
  const command = page.locator("#terminal-input");
  await command.fill("pwd");
  await command.press("ArrowUp");
  await expect(command).toHaveValue("pwd");
  await command.press("Enter");
  await command.fill("intersect 1 1 -3");
  await command.press("ArrowDown");
  await expect(command).toHaveValue("intersect 1 1 -3");
  await command.press("ArrowUp");
  await expect(command).toHaveValue("pwd");
  await command.press("ArrowDown");
  await expect(command).toHaveValue("intersect 1 1 -3");
});
