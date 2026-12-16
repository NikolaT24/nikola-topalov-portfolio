import { test, expect } from "./fixture.mjs";

test("a saved list link restores the original values and clears an invalid draft", async ({
  page,
}) => {
  await page.goto("/engineering/structures/?values=-99%2C99&step=2#list");
  const input = page.locator("#ds-values");
  await expect(input).toHaveValue("-99, 99");
  await input.fill("1,,2");
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await page.locator('[data-player="list"] [data-step-link]').click();
  await expect(input).toHaveValue("-99, 99");
  await expect(input).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#ds-list-error")).toBeEmpty();
  await expect(page.locator('[data-player="list"] [data-position]')).toHaveText(
    "Step 2 / 7",
  );
});

test("linked-list trace rewires one next field per node and rewinds by keyboard", async ({
  page,
}) => {
  await page.goto("/engineering/structures/#list");
  const player = page.locator('[data-player="list"]');
  await player.getByRole("button", { name: "Next step in list" }).click();
  await expect(player.locator("[data-action]")).toHaveText(
    "Save the successor",
  );
  await player.getByRole("button", { name: "Next step in list" }).click();
  await expect(player.locator(".ds-board-head")).toContainText("1 link write");
  await expect(player.getByRole("img")).toHaveAttribute(
    "aria-label",
    /n subscript 0 with value 7 points to null/,
  );
  await expect(player.locator(".ds-node-name msub mn")).toHaveText([
    "0",
    "1",
    "2",
    "3",
  ]);
  await expect(player.locator(".ds-registers msub mn")).toHaveText(["0", "1"]);
  const position = player.getByRole("slider");
  await position.focus();
  await position.press("End");
  await expect(player.locator("[data-note]")).toContainText("The head is 4");
  await expect(player.locator(".ds-board-head")).toContainText("4 link writes");
  await position.press("Home");
  await expect(player.locator("[data-position]")).toHaveText("Step 0 / 13");
});

test("editable list handles duplicates and the empty case, preserving a valid trace on error", async ({
  page,
}) => {
  await page.goto("/engineering/structures/#list");
  const player = page.locator('[data-player="list"]');
  const input = page.getByLabel("Node values");
  await input.fill("4, 4");
  await page.getByRole("button", { name: "Load list" }).click();
  await expect(player.getByRole("img")).toHaveAttribute(
    "aria-label",
    /n subscript 0 with value 4 points to n subscript 1. n subscript 1 with value 4 points to null/,
  );
  await input.fill("10,abc");
  await page.getByRole("button", { name: "Load list" }).click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(player.locator("[data-position]")).toHaveText("Step 0 / 7");
  await input.fill("");
  await page.getByRole("button", { name: "Load list" }).click();
  await expect(player.getByRole("img")).toHaveAccessibleName(
    "Empty linked list",
  );
  await player.getByRole("button", { name: "Next step in list" }).click();
  await expect(player.locator("[data-note]")).toContainText(
    "No links were written",
  );
});

test("tree search reflects shape; insertion attaches one leaf and can be replayed", async ({
  page,
}) => {
  await page.goto("/engineering/structures/#tree");
  const player = page.locator('[data-player="tree"]');
  const cursor = player.getByRole("slider");
  await cursor.focus();
  await cursor.press("End");
  await expect(player.locator(".ds-board-head")).toContainText("3 comparisons");
  await expect(player.locator(".ds-visits")).toContainText("8 → 12 → 10");
  await page.getByLabel("Tree shape").selectOption("chain");
  await page.getByRole("button", { name: "Run operation" }).click();
  await cursor.focus();
  await cursor.press("End");
  await expect(player.locator(".ds-board-head")).toContainText("5 comparisons");
  await page.getByLabel("Operation", { exact: true }).selectOption("insert");
  await page.getByLabel("Target key").fill("5");
  await page.getByRole("button", { name: "Run operation" }).click();
  await cursor.focus();
  await cursor.press("End");
  await expect(player.locator("[data-action]")).toHaveText("Attach a leaf");
  await expect(player.locator("[data-note]")).toHaveText(
    "5 becomes the left child of 6.",
  );
  await cursor.press("ArrowLeft");
  await expect(player.locator("[data-action]")).toHaveText("Compare with 6");
});
test.describe("static traces", () => {
  test.use({ javaScriptEnabled: false });
  test("both transcripts and diagrams remain available without scripting", async ({
    page,
  }) => {
    await page.goto("/engineering/structures/");
    for (const kind of ["list", "tree"]) {
      const player = page.locator(`[data-player="${kind}"]`);
      await expect(player.getByRole("img")).toBeVisible();
      await expect(player.getByRole("slider")).toBeHidden();
      await player.locator("summary").click();
      await expect(player.locator(".ds-log li").last()).toContainText(
        kind === "list" ? "new head" : "Key found",
      );
    }
  });
});

test("links reopen an exact list edit or tree operation while the other player keeps its default", async ({
  page,
}) => {
  await page.goto(
    "/engineering/structures/?shape=balanced&op=insert&key=5&step=4#tree",
  );
  const tree = page.locator('[data-player="tree"]');
  const list = page.locator('[data-player="list"]');
  await expect(tree.locator("[data-action]")).toHaveText("Attach a leaf");
  await expect(page.getByLabel("Target key")).toHaveValue("5");
  await expect(list.locator("[data-position]")).toHaveText("Step 0 / 13");
  await page.getByLabel("Node values").fill("3, -9, 3");
  await page.getByRole("button", { name: "Load list" }).click();
  await list.getByRole("slider").focus();
  await list.getByRole("slider").press("End");
  const link = await list
    .getByRole("link", { name: "Link to this step" })
    .getAttribute("href");
  await page.goto(link);
  await expect(list.locator("[data-action]")).toHaveText("Return the new head");
  await expect(page.getByLabel("Node values")).toHaveValue("3, -9, 3");
  await expect(tree.locator("[data-position]")).toHaveText("Step 0 / 4");
});

test("translated step controls leave a usable slider on a narrow phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/de/engineering/structures/");
  await page.evaluate(() => document.fonts.ready);
  for (const kind of ["list", "tree"]) {
    const player = page.locator(`[data-player="${kind}"]`);
    const slider = player.getByRole("slider");
    const next = player.locator("[data-next]");
    const previous = player.locator("[data-prev]");
    await slider.scrollIntoViewIfNeeded();
    const [range, back, forward] = await player.evaluate((element) =>
      ["[data-cursor]", "[data-prev]", "[data-next]"].map((selector) =>
        element.querySelector(selector).getBoundingClientRect().toJSON(),
      ),
    );
    expect(range.width).toBeGreaterThan(120);
    expect(range.y + range.height).toBeLessThanOrEqual(back.y + 1);
    expect(back.x + back.width).toBeLessThanOrEqual(forward.x + 1);
    await slider.focus();
    await slider.press("End");
    await expect(next).toBeDisabled();
    await expect(previous).toBeEnabled();
  }
});
