import { test, expect } from "./fixture.mjs";

const texSource = 'annotation[encoding="application/x-tex"]';

async function expectCenteredFormula(column) {
  const offset = await column.evaluate(async (element) => {
    await document.fonts.ready;
    // The MathML block can span the whole column even with the formula at its left edge.
    const presentation = element.querySelector(
      ".tex-display semantics",
    ).firstElementChild;
    const range = document.createRange();
    range.selectNodeContents(presentation);
    const ink = range.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return Math.abs((ink.left + ink.right - box.left - box.right) / 2);
  });
  expect(offset).toBeLessThan(2);
}

function sliderSettings(page) {
  return page
    .locator('#lab-controls input[type="range"]')
    .evaluateAll((fields) =>
      fields.map((field) => [
        field.id,
        field.valueAsNumber,
        Number(field.min),
        Number(field.max),
        Number(field.step || 1),
      ]),
    );
}

test("the projection and record studies keep their TeX, proofs and slider settings across switches", async ({
  page,
}) => {
  await page.goto("/#lab");
  const panel = page.locator("#lab-description");
  const projection = page.getByRole("button", {
    name: "Projection",
    exact: true,
  });
  const records = page.getByRole("button", { name: "Records", exact: true });
  const projectionSource = await panel.locator(texSource).allTextContents();
  expect(projectionSource.join(" ")).toContain("\\frac");
  await expect(panel.locator(".tex-display annotation")).toHaveText(
    String.raw`x' = \frac{fx}{z},\ y' = \frac{fy}{z}.`,
  );
  await expectCenteredFormula(panel);
  await expect(panel.locator("mfrac").first()).toBeVisible();
  expect(await sliderSettings(page)).toEqual([
    ["focal", 2.1, 1.2, 2.7, 0.1],
    ["turn", -23, -80, 80, 1],
  ]);
  await page.locator("#focal").press("ArrowRight");
  await records.click();
  expect(await sliderSettings(page)).toEqual([
    ["draws", 40, 2, 140, 1],
    ["dimensions", 3, 1, 6, 1],
  ]);
  expect(
    (await panel.locator(texSource).allTextContents()).join(" "),
  ).toContain("\\sum");
  await expect(panel.locator("mfrac").first()).toBeVisible();
  await expectCenteredFormula(panel);
  await page.locator("#proof-records summary").click();
  await expect(
    page.locator("#proof-records").getByRole("math").first(),
  ).toBeVisible();
  await page.locator("#dimensions").press("ArrowRight");
  await projection.click();
  await expect(page.locator("#focal")).toHaveValue("2.2");
  expect(await panel.locator(texSource).allTextContents()).toEqual(
    projectionSource,
  );
  await expectCenteredFormula(panel);
  await expect(page.locator("#proof-records")).toBeHidden();
  await records.click();
  await expect(page.locator("#dimensions")).toHaveValue("4");
});

test.describe("typeset mathematics without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("projection proofs expose their fractions and fit a 320 pixel screen", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/#print-construction");
    await expect(page.locator(".camera-derivation")).toHaveAttribute(
      "open",
      "",
    );
    await page.locator("#proof-projection summary").click();
    const proof = page.locator("#proof-projection");
    await expect(proof.getByRole("math").first()).toBeVisible();
    expect(
      (await proof.locator(texSource).allTextContents()).join(" "),
    ).toContain("\\lambda");
    await expect(
      page.locator("#print-construction mfrac").first(),
    ).toBeVisible();
    await expectCenteredFormula(page.locator("#lab-description"));
    await expectCenteredFormula(page.locator("#print-construction"));
    const outOfBounds = await page
      .locator("#lab math:visible")
      .evaluateAll(async (equations) => {
        await document.fonts.ready;
        return equations
          .filter((equation) => {
            const range = document.createRange();
            range.selectNodeContents(
              equation.querySelector("semantics").firstElementChild,
            );
            const bounds = range.getBoundingClientRect();
            return (
              bounds.left < -1 ||
              bounds.right > document.documentElement.clientWidth + 1
            );
          })
          .map((equation) => equation.querySelector("annotation").textContent);
      });
    expect(outOfBounds).toEqual([]);
  });
  test("the precision error bound is centered in its technical note", async ({
    page,
  }) => {
    await page.goto("/engineering/precision/");
    const note = page.locator(".technical-note");
    await expect(note.locator(".tex-display math")).toBeVisible();
    await expectCenteredFormula(note);
  });
});
