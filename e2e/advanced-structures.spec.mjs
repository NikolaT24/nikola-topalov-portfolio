import { test, expect } from "./fixture.mjs";

const route = "/engineering/structures/";

for (const locale of ["", "/de"]) {
  test(`replaying a rewired loop in the same document restores the chosen experiment (${locale || "en"})`, async ({
    page,
  }) => {
    await page.goto(locale + route + "?nodes=9&join=4#cycle");
    const join = page.locator("#cy-join");
    const replay = page.locator("#read-replay");
    await expect(join).toHaveValue("4");
    await join.selectOption("null");
    await page.locator('[data-cy-method="brent"]').click();
    await page.locator("[data-cy-end]").click();
    await expect(page.locator("#cy-read")).not.toHaveValue("0");
    await replay.click();
    await expect(join).toHaveValue("4");
    await expect(page.locator("#cy-read")).toHaveValue("0");
    await expect(page.locator('[data-cy-method="floyd"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("[data-cy-tail] msub mn")).toHaveText(["8", "4"]);
    await page.locator("#cy-count").selectOption("3");
    await page.locator('.chapter-nav a[href="#versions"]').click();
    await replay.focus();
    await replay.press("Enter");
    await expect(page.locator("#cy-count")).toHaveValue("9");
    await expect(join).toHaveValue("4");
  });
}

test("a visitor can predict the first meeting, inspect detection, and rewire the tail", async ({
  page,
}) => {
  await page.goto(route + "#cycle");
  const cycle = page.locator("#cycle");
  const answer = cycle.locator("#cy-guess");
  const check = cycle.getByRole("button", { name: "Check prediction" });
  const feedback = cycle.locator("#cy-feedback");
  const cursor = cycle.locator("#cy-read");
  // The graph uses the same notation as the prose; its payload is a separate line.
  const node = cycle.locator("[data-cy-map] .cy-cell").first();
  const bounds = await node.evaluate(async (cell) => {
    await document.fonts.ready;
    const rect = (selector) =>
      cell.querySelector(selector).getBoundingClientRect();
    const base = rect("msub mi");
    const index = rect("msub mn");
    const value = rect(".cy-payload");
    return {
      baseCenter: base.y + base.height / 2,
      indexCenter: index.y + index.height / 2,
      payloadCenter: value.y + value.height / 2,
    };
  });
  expect(bounds.indexCenter).toBeGreaterThan(bounds.baseCenter);
  expect(bounds.payloadCenter).toBeGreaterThan(bounds.indexCenter);
  await expect(cycle.locator("#cy-count")).toHaveValue("8");
  await expect(cycle.locator("#cy-join")).toHaveValue("3");

  // For 0 → 1 → … → 7 → 3, Floyd first meets at 5, two nodes past the entry.
  await answer.selectOption("3");
  await check.click();
  const firstAnswer = await feedback.innerText();
  await expect(feedback.locator("msub mn")).toHaveText("5");
  await answer.selectOption("5");
  await check.click();
  await expect(feedback).not.toHaveText(firstAnswer);

  await cursor.focus();
  await cursor.press("End");
  const terminal = await cursor.inputValue();
  expect(Number(terminal)).toBeGreaterThan(0);
  await cursor.press("Home");
  await expect(cursor).toHaveValue("0");
  await cursor.press("ArrowRight");
  await expect(cursor).toHaveValue("1");

  await expect(cycle.locator("[data-cy-action] msub mn")).toHaveText([
    "0",
    "1",
  ]);
  await expect(cycle.locator("[data-cy-registers] msub mn")).toHaveText([
    "0",
    "1",
  ]);

  await cycle.locator("#cy-join").selectOption("null");
  await answer.selectOption("null");
  await check.click();
  await expect(feedback).toContainText(/correct|exact|yes/i);
  await cycle.locator('[data-cy-method="brent"]').click();
  await cycle.getByRole("button", { name: "Run to detection" }).click();
  await expect(cycle.locator('[data-cy-total="brent"]')).toContainText(/8/);
});

test("node pickers render mathematical subscripts in the menu and selected value", async ({
  page,
}) => {
  await page.goto(route + "#cycle");
  const join = page.locator("#cy-join");
  const guess = page.locator("#cy-guess");

  async function checkFormula(label, index) {
    await expect(label.locator("msub mi")).toHaveText("n");
    await expect(label.locator("msub mn")).toHaveText(String(index));
    await expect(
      label.locator('annotation[encoding="application/x-tex"]'),
    ).toHaveText(`n_{${index}}`);
  }

  await checkFormula(join.locator("selectedcontent"), 3);
  await join.click();
  const destination = join.locator('option[value="6"]');
  await expect(destination).toBeVisible();
  await checkFormula(destination, 6);
  await destination.click();
  await expect(join).toHaveValue("6");
  await checkFormula(join.locator("selectedcontent"), 6);

  await page.locator("#cy-count").selectOption("3");
  await expect(join).toHaveValue("2");
  await checkFormula(join.locator("selectedcontent"), 2);
  await expect(guess.locator('option[value="3"]')).toHaveCount(0);
  await guess.click();
  const prediction = guess.locator('option[value="2"]');
  await checkFormula(prediction, 2);
  await prediction.click();
  await checkFormula(guess.locator("selectedcontent"), 2);
  await page.locator("#cy-check").click();
  await expect(page.locator("#cy-feedback")).toContainText("Correct");

  await join.selectOption("null");
  await expect(join.locator("selectedcontent")).toContainText("open chain");
  await expect(page.locator("[data-cy-tail] msub mn")).toHaveText("2");
  await expect(page.locator("[data-cy-tail]")).toContainText("null");
  await expect(page.locator("[data-cy-map] .cy-cell msub mn")).toHaveText([
    "0",
    "1",
    "2",
  ]);
  await expect(guess).toHaveValue("");
  await expect(page.locator("#cy-check")).toBeDisabled();
});

test("booking branches preserve their parent and reveal the exact amount of structural sharing", async ({
  page,
}) => {
  await page.goto(route + "#versions");
  const tree = page.locator("#versions");
  const version = tree.locator("#seat-version");
  const comparison = tree.locator("#seat-compare");
  const seat = tree.locator("#seat-key");
  const commit = tree.locator("#seat-commit");
  const result = tree.locator("[data-seat-result]");
  const distinct = tree.locator('[data-seat-count="distinct"]');
  const shared = tree.locator('[data-seat-count="shared"]');
  await expect(tree.locator(".pt-plot-head msub mn")).toHaveText(["2", "0"]);
  await expect(version.locator("selectedcontent msub mn")).toHaveText("2");
  await expect(comparison.locator("selectedcontent msub mn")).toHaveText("0");
  await expect(version).toHaveValue("2");
  await expect(comparison).toHaveValue("0");
  await expect(distinct).toHaveText("4");
  await expect(shared).toHaveText("11");

  // A sibling that copied the opposite half only shares eight of fifteen allocations.
  await comparison.selectOption("1");
  await expect(distinct).toHaveText("7");
  await expect(shared).toHaveText("8");

  const query = async (from, to) => {
    await tree.locator("#seat-from").selectOption(String(from));
    await tree.locator("#seat-to").selectOption(String(to));
    await tree.locator("#seat-query").click();
    return result.locator("strong").innerText();
  };
  await version.selectOption("0");
  const parentResult = await query(3, 4);
  await version.selectOption("1");
  const firstBranchResult = await query(3, 4);
  expect(parentResult).toBe("0 of 2 seats reserved");
  expect(firstBranchResult).toBe("1 of 2 seats reserved");

  // Creating another child of v0 leaves both original branches queryable.
  await version.selectOption("0");
  await seat.selectOption("3");
  await commit.click();
  await expect(version.locator("selectedcontent msub mn")).toHaveText("3");
  await expect(version).toHaveValue("3");
  await expect(comparison).toHaveValue("0");
  await expect(distinct).toHaveText("4");
  await expect(shared).toHaveText("11");
  await expect(tree.locator("[data-seat-status] msub mn")).toHaveText([
    "3",
    "0",
    "0",
  ]);
  expect(await query(3, 3)).toBe("1 of 1 seat reserved");
  await commit.click();
  await expect(version).toHaveValue("4");
  expect(await query(3, 3)).toBe("0 of 1 seat reserved");
  await version.selectOption("3");
  expect(await query(3, 3)).toBe("1 of 1 seat reserved");
  await version.selectOption("0");
  expect(await query(3, 4)).toEqual(parentResult);
  await version.selectOption("1");
  expect(await query(3, 4)).toEqual(firstBranchResult);
  await tree.locator("#seat-from").selectOption("7");
  await tree.locator("#seat-to").selectOption("2");
  await tree.locator("#seat-query").click();
  await expect(tree.locator("#seat-to")).toBeFocused();
  await expect(tree.locator("#seat-to")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(await query(1, 8)).toBe("3 of 8 seats reserved");
});

test("native pickers preserve subscripts for nodes and double-digit snapshot IDs", async ({
  page,
}) => {
  // Exercise the textual choices used by system-owned select dialogs.
  await page.addInitScript(() => {
    delete window.HTMLSelectedContentElement;
  });
  await page.goto(route + "#versions");
  const join = page.locator("#cy-join");
  await expect(join.locator("option:checked")).toHaveText(/₃$/);
  await join.selectOption("6");
  await expect(join.locator("option:checked")).toHaveText(/₆$/);
  await expect(page.locator("[data-cy-tail] msub mn")).toHaveText(["7", "6"]);

  const commit = page.locator("#seat-commit");
  for (let id = 3; id <= 10; id++) await commit.click();
  const version = page.locator("#seat-version");
  await expect(version).toHaveValue("10");
  await expect(version.locator("option:checked")).toContainText("₁₀");
  await expect(page.locator(".pt-plot-head msub mn")).toHaveText(["10", "9"]);
});

test.describe("printable experiments", () => {
  test.use({ javaScriptEnabled: false });

  test("both exhibits expose the worked data and source when JavaScript is unavailable", async ({
    page,
  }) => {
    await page.goto(route);
    const fits = await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    );
    expect(fits).toBe(true);
    const cycle = page.locator("#cycle");
    await cycle
      .getByText("Read the detection results", { exact: true })
      .click();
    await expect(cycle.locator("[data-cy-result]")).toContainText(
      "Floyd uses 15 link reads and Brent uses 12",
    );
    await expect(cycle.locator("[data-cy-result] msub mn")).toHaveText([
      "5",
      "3",
    ]);
    await expect(cycle.locator("[data-cy-map] .cy-cell msub mn")).toHaveText([
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
    ]);
    await expect(cycle.locator("[data-cy-tail] msub mn")).toHaveText([
      "7",
      "3",
    ]);
    await expect(page.locator("#read-atlas th[scope=row] msub mn")).toHaveText([
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
    ]);
    await expect(page.locator("#read-result msub mn")).toHaveText("3");
    await expect(cycle.locator('a[href="/source/cycle.ts"]')).toBeVisible();
    const tree = page.locator("#versions");
    await expect(tree.locator("[data-seat-board]")).toBeVisible();
    await expect(tree.locator('[data-seat-count="shared"]')).toHaveText("11");
    await expect(tree.locator('a[href="/source/persistent.ts"]')).toBeVisible();
  });
});

test("keyboard selection in the cost map replays the chosen topology", async ({
  page,
}) => {
  await page.goto(route);
  const start = page.getByRole("button", {
    name: "8 nodes, tail to n subscript 3, 3 reads saved",
  });
  await start.focus();
  await start.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const target = page.getByRole("button", {
    name: "9 nodes, tail to n subscript 4, 3 reads saved",
  });
  await expect(target).toBeFocused();
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#read-result msub mn")).toHaveText("4");
  await page.keyboard.press("Tab");
  const replay = page.getByRole("link", { name: "Replay this loop" });
  await expect(replay).toBeFocused();
  await replay.press("Enter");
  await expect(page.locator("#cy-count")).toHaveValue("9");
  await expect(page.locator("#cy-join")).toHaveValue("4");
  await expect(page.locator("#read-result msub mn")).toHaveText("4");
  await expect(page.locator("[data-cy-tail] msub mn")).toHaveText(["8", "4"]);
  await page.locator(".cy-results summary").click();
  await expect(page.locator("[data-cy-result] msub mn")).toHaveText(["5", "4"]);
});
