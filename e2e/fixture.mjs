import { test as base, expect } from "@playwright/test";
import worker from "../dist/server/index.js";

/**
 * Portable integration mode gives each browser the exact built Worker as its network handler.
 * CI's default mode exercises the Node HTTP adapter. The browser test cases are identical.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(page);
    expect(errors, "Unexpected application errors").toEqual([]);
  },
  context: async ({ context }, use) => {
    if (process.env.TEST_IN_PROCESS === "1") {
      await context.route("https://portfolio.test/**", async (route) => {
        const call = route.request();
        const body = call.postDataBuffer();
        const request = new Request(call.url(), {
          method: call.method(),
          headers: await call.allHeaders(),
          body: body ?? undefined,
        });
        const response = await worker.fetch(request);
        await route.fulfill({
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body: Buffer.from(await response.arrayBuffer()),
        });
      });
    }
    await use(context);
  },
});
export { expect };
