import { test, expect } from "./fixture.mjs";
test("the homepage compares concurrency policies and numerical predicates", async ({
  page,
}) => {
  await page.goto("/#bench");
  await page.getByRole("button", { name: "Atomic claim", exact: true }).click();
  await expect(page.locator("#home-readout")).toContainText("Holds");
  await page.locator("[data-home-study=precision]").click();
  await expect(page.locator("#home-readout")).toContainText("BigInt fallback");
  await page
    .getByRole("button", { name: "Small triangle", exact: true })
    .click();
  await expect(page.locator("#home-readout")).toContainText(
    "Certified float sign",
  );
  await expect(page.locator("#bench-deep")).toHaveAttribute(
    "href",
    /engineering\/precision/,
  );
  await page.locator("#bench-deep").click();
  await expect(page.locator("#precision-board")).toBeVisible();
});
test("the data structures bench links its measured fixtures to both experiments", async ({
  page,
}) => {
  await page.goto("/#bench");
  // This scenario tests the enhanced preview. The static link works sooner.
  await expect(page.locator('[data-home-option="0"]')).toBeEnabled();
  await expect(page.locator('[data-home-option="0"]')).not.toHaveAttribute(
    "inert",
    "",
  );
  await page.locator("[data-home-study=structures]").click();
  const panel = page.locator("#home-readout");
  await expect(panel.locator(".delta-pair strong")).toHaveText(["15", "12"]);
  await expect(panel.locator(".kernel-path msub mn")).toHaveText("3");
  await expect(panel.locator(".kernel-path")).toContainText("period 5");
  await expect(page.locator("#bench-deep")).toHaveAttribute(
    "href",
    "/engineering/structures/#cycle",
  );
  await page
    .getByRole("button", { name: "Versioned seats", exact: true })
    .click();
  await expect(panel.locator(".delta-pair strong")).toHaveText(["1", "0"]);
  await expect(panel.locator(".scope-heading msub mn")).toHaveText("0");
  await expect(panel.locator(".delta-pair msub mn")).toHaveText(["1", "2"]);
  await expect(panel).toContainText("4 nodes copied · 11 shared");
  await page.locator("#bench-deep").click();
  await expect(page).toHaveURL(/#versions$/);
  await expect(page.locator("#versions h2").first()).toBeInViewport();
  await page.keyboard.press("Control+k");
  const search = page
    .getByRole("dialog", { name: "Command palette" })
    .getByRole("combobox");
  await search.fill("Floyd");
  await search.press("Enter");
  await expect(page).toHaveURL(/#cycle$/);
  await expect(page.locator("#cycle h2").first()).toBeInViewport();
});
test("four-client exploration produces a reproducible counterexample and atomic repair", async ({
  page,
}) => {
  await page.goto("/engineering/concurrency/");
  await page.locator("#race-clients").selectOption("4");
  await expect(page.locator("#schedule-total")).toHaveText("—");
  const schedule = page.locator("#race-pattern");
  const witness = schedule.locator('option[value="witness"]');
  await expect(witness).toHaveJSProperty("disabled", true);
  await page.locator("#race-explore").click();
  await expect(page.locator("#schedule-total")).toHaveText("2,520");
  await expect(page.locator("#split-fail")).toHaveText("2,160");
  await expect(page.locator("#cas-fail")).toHaveText("0");
  await expect(witness).toHaveJSProperty("disabled", false);
  await page.locator("#race-witness").click();
  await expect(schedule).toHaveValue("witness");
  await schedule.selectOption("serial");
  await expect(page.locator("#race-board")).toContainText("Holds");
  await schedule.selectOption("witness");
  await expect(page.locator("#race-board")).toContainText("Broken");
  await page.getByRole("button", { name: "Atomic claim", exact: true }).click();
  await expect(page.locator("#race-board")).toContainText("Holds");
  await page.locator("#race-back").click();
  const link = await page.locator("#race-permalink").getAttribute("href");
  await page.goto(link);
  await expect(page.locator("#race-position")).toHaveText("7 / 8");
  await expect(page.locator("[data-policy=cas]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#race-next").click();
  await expect(page.locator("#race-position")).toHaveText("8 / 8");
});
test("precision presets, custom coordinates and URL replays agree", async ({
  page,
}) => {
  await page.goto("/engineering/precision/");
  await page.locator("#kernel-preset").selectOption("minus");
  await expect(page.locator("#precision-board")).toContainText("Right turn");
  await page.locator("#kernel-preset").selectOption("ordinary");
  await page.getByRole("spinbutton", { name: "Point C y" }).fill("4");
  await page.getByRole("button", { name: "Evaluate coordinates" }).click();
  await expect(
    page.locator("#precision-board .delta-pair > div").last(),
  ).toContainText("+15");
  const link = await page.locator("#kernel-permalink").getAttribute("href");
  await page.goto(link);
  await expect(page.getByRole("spinbutton", { name: "Point C y" })).toHaveValue(
    "4",
  );
  await expect(page.locator("#precision-board")).toContainText("+15");
});
test("verifier checks the seed and reports the actual comparison counts", async ({
  page,
}) => {
  await page.goto("/engineering/precision/?seed=17");
  await expect(page.locator("#kernel-seed")).toHaveValue("17");
  await expect(page.locator("#kernel-tested")).toHaveText("—");
  await page.locator("#kernel-seed").fill("42");
  await page.locator("#kernel-verify").click();
  await expect(page.locator("#kernel-tested")).toHaveText("23,817");
  await expect(page.locator("#kernel-misses")).toHaveText("1,318");
  await expect(page.locator("#kernel-errors")).toHaveText("0");
  await expect(page.locator("#kernel-fallbacks")).toHaveText("6,752");
  await page.locator("#kernel-seed").fill("-1");
  await page.locator("#kernel-verify").click();
  await expect(page.locator("#verify-status")).toContainText(
    "Choose an integer",
  );
});
test("a terminal user can run the exact same orientation and concurrency code", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.locator("#palette-input").fill("Open terminal");
  await page.keyboard.press("Enter");
  await page
    .locator("#terminal-input")
    .fill("orient 0 0 134217728 134217727 268435457 268435455");
  await page.locator("#terminal-input").press("Enter");
  await expect(page.locator("#terminal-log")).toContainText(
    "Left turn · raw binary64 0 · exact path",
  );
  await page.locator("#terminal-input").fill("race 3");
  await page.locator("#terminal-input").press("Enter");
  await expect(page.locator("#terminal-log")).toContainText(
    "90 legal schedules · split violations 72 · compare-exchange violations 0",
  );
});
test.describe("reading without scripting", () => {
  test.use({ javaScriptEnabled: false });
  test("both engineering studies expose their evidence and standalone code", async ({
    page,
  }) => {
    await page.goto("/#bench", { waitUntil: "networkidle" });
    await page.locator("[data-home-study=precision]").click();
    await expect(page.locator("#kernel-tested")).toHaveText("23,817");
    await expect(page.locator("#precision-board")).toContainText(
      "BigInt fallback",
    );
    await page.waitForLoadState("networkidle");
    const crossLink = page.getByRole("link", {
      name: "Open the concurrency lab",
    });
    await crossLink.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#split-fail")).toHaveText("4");
    await expect(
      page.getByRole("link", { name: "Download seat-race.cpp" }),
    ).toHaveAttribute("download", "");
  });
});
test("the projection deep link opens the derivation and the C++ chart switches workloads", async ({
  page,
}) => {
  await page.goto("/#print-construction");
  await expect(page.locator("#lab .camera-derivation")).toHaveAttribute(
    "open",
    "",
  );
  await expect(
    page.getByRole("heading", { name: "Why the far edge narrows." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Read the projection source" }),
  ).toHaveAttribute("href", "/source/camera.ts");
  await page.getByRole("link", { name: "Return to the portrait" }).click();
  await page.locator('#work a[href="/work/eventy/#performance"]').click();
  await expect(page.locator("#performance .time-chart:visible")).toContainText(
    "4,096 requested seats",
  );
  await page.locator("#performance").getByText("64", { exact: true }).click();
  await expect(page.locator("#performance .time-chart:visible")).toContainText(
    "64 requested seats",
  );
  await expect(page.locator("#performance .time-chart:visible")).toContainText(
    "4.67 µs",
  );
});

test("terminal keeps concurrent replies beside their commands and respects clear", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.locator("#palette-input").fill("Open terminal");
  await page.locator("#palette-input").press("Enter");
  const field = page.locator("#terminal-input");
  const log = page.locator("#terminal-log");
  async function submit(command) {
    await field.fill(command);
    await field.press("Enter");
  }
  async function delayOrder() {
    let release, arrived;
    const pending = new Promise((resolve) => (arrived = resolve));
    const gate = new Promise((resolve) => (release = resolve));
    await page.route(
      "**/api/v1/orders/PO-1042",
      async (route) => {
        arrived();
        await gate;
        await route.fulfill({ json: { orderId: "PO-1042" } });
      },
      { times: 1 },
    );
    await submit("api PO-1042");
    await pending;
    return release;
  }

  const release = await delayOrder();
  await submit("pwd");
  release();
  await expect(
    log
      .locator(".terminal-in")
      .filter({ hasText: "api PO-1042" })
      .locator("+ p"),
  ).toContainText("HTTP 200");
  await expect(log.locator("p").last()).toHaveText("/home/nikola/portfolio");

  const finishCleared = await delayOrder();
  await submit("clear");
  const completed = page.waitForResponse("**/api/v1/orders/PO-1042");
  finishCleared();
  await (await completed).finished();
  await submit("pwd");
  await expect(log.locator("p")).toHaveText([
    "$ pwd",
    "/home/nikola/portfolio",
  ]);
});
