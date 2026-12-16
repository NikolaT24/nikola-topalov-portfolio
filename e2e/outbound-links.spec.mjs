import { once } from "node:events";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { httpServer } from "../scripts/http-server.mjs";
import worker from "../dist/server/index.js";
import { test, expect } from "./fixture.mjs";
import { github } from "../src/catalog.ts";

test("GitHub opens outside an embedded portfolio from a link, palette or terminal", async ({
  page,
  context,
}) => {
  await page.route("**/portfolio-embed", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<iframe title="Portfolio" src="/" style="width:100%;height:90vh"></iframe>',
    }),
  );
  // GitHub refuses framing. This controlled destination exercises that policy offline.
  await context.route(github, (route) =>
    route.fulfill({
      headers: { "content-type": "text/html", "x-frame-options": "DENY" },
      body: "<title>GitHub destination</title>",
    }),
  );
  await page.goto("/portfolio-embed");
  const frame = page.frameLocator('iframe[title="Portfolio"]');
  async function checkNewTab(trigger) {
    const [opened] = await Promise.all([
      context.waitForEvent("page"),
      trigger(),
    ]);
    await expect(opened).toHaveURL(github);
    await expect(opened).toHaveTitle("GitHub destination");
    expect(await opened.evaluate(() => window.opener)).toBeNull();
    await expect(frame.locator("#portfolio-name")).toBeAttached();
    await opened.close();
  }
  await checkNewTab(() =>
    frame.getByRole("link", { name: "GitHub", exact: true }).click(),
  );
  await frame.getByRole("link", { name: "Skip to content" }).press("Control+k");
  const search = frame.getByRole("combobox");
  await search.fill("GitHub");
  await checkNewTab(() => search.press("Enter"));
  await frame.getByRole("button", { name: "Terminal", exact: true }).click();
  const command = frame.locator("#terminal-input");
  await command.fill("open github");
  await checkNewTab(() => command.press("Enter"));
});

test("every file-index download delivers the expected bytes and filename", async ({
  context,
  page,
  baseURL,
}) => {
  // Chromium downloads files outside Playwright's page routing layer.
  const server =
    process.env.TEST_IN_PROCESS === "1"
      ? httpServer((request) => worker.fetch(request))
      : null;
  try {
    let index = new URL("/files/", baseURL);
    if (server) {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      index = new URL("/files/", `http://127.0.0.1:${server.address().port}`);
    }
    await page.goto(index.href);
    const downloads = await page
      .locator("main a[download]")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(downloads.length).toBeGreaterThan(0);
    for (const href of downloads) {
      await test.step(href, async () => {
        // Each download is a separate visit. A rapid burst in one document hits Chromium's download throttle.
        const visit = await context.newPage();
        try {
          await visit.goto(index.href);
          const url = new URL(href, index);
          const expected = await worker.fetch(new Request(url));
          expect(expected.status).toBe(200);
          const [download] = await Promise.all([
            visit.waitForEvent("download"),
            visit.locator(`a[download][href="${href}"]`).click(),
          ]);
          expect(download.suggestedFilename()).toBe(
            url.pathname.split("/").at(-1),
          );
          expect(await download.failure()).toBeNull();
          const hash = (bytes) =>
            createHash("sha256").update(bytes).digest("hex");
          const file = await readFile(await download.path());
          expect(file.byteLength).toBeGreaterThan(0);
          expect(hash(file)).toEqual(
            hash(Buffer.from(await expected.arrayBuffer())),
          );
        } finally {
          await visit.close();
        }
      });
    }
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
  }
});
