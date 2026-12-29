import { test, expect } from "./fixture.mjs";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
test("identity, direct résumé, and responsive navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    "Nikola Topalov",
  );
  await expect(page.locator(".mast .nav-resume")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.locator(".mast .nav-resume").click();
  await expect(page).toHaveURL(/\/resume\/$/);
  const save = page.getByRole("link", { name: "Download résumé (PDF)" });
  const file = await save.evaluate(async (link) => {
    const response = await fetch(link.href);
    const bytes = new Uint8Array(await response.arrayBuffer());
    return {
      type: response.headers.get("content-type"),
      signature: new TextDecoder().decode(bytes.slice(0, 5)),
      disposition: response.headers.get("content-disposition"),
    };
  });
  expect(file.type).toBe("application/pdf");
  expect(file.signature).toBe("%PDF-");
  expect(file.disposition).toContain("Nikola-Topalov-Resume.pdf");
  if (process.env.TEST_IN_PROCESS !== "1") {
    const downloaded = page.waitForEvent("download");
    await save.click();
    const pdf = await downloaded;
    expect(pdf.suggestedFilename()).toBe("Nikola-Topalov-Resume.pdf");
    expect((await readFile(await pdf.path())).subarray(0, 5).toString()).toBe(
      "%PDF-",
    );
  }
  if (await page.locator(".mobile-nav").isVisible()) {
    await page.locator(".mobile-nav summary").click();
    await page.locator('.mobile-nav a[href="/#contact"]').click();
  } else await page.locator('.desktop-nav a[href="/#contact"]').click();
  const contact = page.locator("#contact");
  await expect(contact.locator(".mail-link")).toBeInViewport();
  await expect(contact.locator(".mail-link")).toHaveAttribute(
    "href",
    "mailto:nikolatopalov10@gmail.com",
  );
  await expect(
    contact.getByRole("link", { name: "+359 889 988 366" }),
  ).toHaveAttribute("href", "tel:+359889988366");
});
test("the public recognition and the case-study shortcuts are easy to find", async ({
  page,
}) => {
  await page.goto("/");
  const intro = page.locator("#overview");
  await expect(
    intro.getByRole("link", { name: "Explore projects" }),
  ).toHaveAttribute("href", "#work");
  await expect(page.locator("#notebook details[data-notebook]")).toHaveCount(3);
  await expect(
    page.locator("#notebook details[data-notebook][open]"),
  ).toHaveCount(0);
  const recognition = page.locator("#profile li").filter({
    has: page.getByRole("heading", { name: "Medalist", exact: true }),
  });
  await expect(recognition).toContainText(
    "Bulgarian National Mathematical Olympiad",
  );
  await expect(recognition).not.toContainText(/\d|\b(gold|silver|bronze)\b/i);
  await expect(page.locator("#lab .camera-derivation")).not.toHaveAttribute(
    "open",
    "",
  );
  const résumé = page
    .locator("#overview")
    .getByRole("link", { name: "View résumé" });
  await expect(résumé).toBeInViewport();
  await résumé.focus();
  await résumé.press("Enter");
  await expect(page).toHaveURL(/\/resume\/$/);
  const résuméSheet = page.locator("main.cv-sheet");
  await expect(
    résuméSheet.getByRole("heading", { name: "Nikola Topalov" }),
  ).toBeVisible();
  await expect(
    résuméSheet.getByRole("link", { name: "Download résumé (PDF)" }),
  ).toBeVisible();
  await résuméSheet.getByRole("link", { name: "Eventy", exact: true }).click();
  const chapters = page.getByRole("navigation", {
    name: "Case study sections",
  });
  await chapters.getByRole("link", { name: "Benchmark" }).click();
  await expect(page.locator("#performance h2")).toBeInViewport();
  await chapters.getByRole("link", { name: "Architecture" }).click();
  await expect(
    page.getByRole("heading", { name: "Architecture and testing" }),
  ).toBeInViewport();
});

test("filters, palette keyboard navigation, terminal, and escape", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Data", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Data Mining Suite", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-work-row="eventy"]')).toBeHidden();
  await expect(page.locator('[data-work-row="paper-trail"]')).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("Open terminal");
  await page.keyboard.press("Enter");
  const term = page.getByRole("dialog", { name: "Portfolio terminal" });
  await expect(term).toBeVisible();
  await term.getByRole("textbox").fill("intersect 1 1 -3 1 -1 -1");
  await term.getByRole("textbox").press("Enter");
  await expect(term.getByRole("log")).toContainText("(2, 1)");
  await term.getByRole("textbox").fill("api PO-1042");
  await term.getByRole("textbox").press("Enter");
  await expect(term.getByRole("log")).toContainText("HTTP 200");
  await page.keyboard.press("Escape");
  await expect(term).toBeHidden();
});
test("both math studies and technical graph respond", async ({ page }) => {
  await page.goto("/#lab");
  await page.getByRole("button", { name: "Records", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Simultaneous records." }),
  ).toBeVisible();
  await page.locator("#dimensions").fill("1");
  await expect(page.locator("#plot-name")).toContainText("4.2785");
  await expect(page.locator('[data-notebook="map"]')).not.toHaveAttribute(
    "open",
    "",
  );
  await page.locator('[data-notebook="map"] > summary').click();
  await page.getByRole("button", { name: "REST APIs", exact: true }).click();
  await expect(page.locator("#concept-detail")).toContainText("workbench");
});
test("the calibration print, camera diagram and slider share a projection", async ({
  page,
}) => {
  await page.goto("/#lab");
  const study = page.locator("#lab .camera-derivation > summary");
  await study.focus();
  await study.press("Enter");
  const slider = page.getByRole("slider", { name: "Tilt the print" });
  const diagram = page.locator("#camera-plan");
  const level = page.getByRole("button", { name: "Level the print" });
  await expect(level).toBeDisabled();
  const original = await diagram.locator("[data-rays]").getAttribute("d");
  await slider.press("End");
  await expect(slider).toHaveValue("32");
  await expect(diagram).toHaveAttribute("aria-label", /32 degrees/);
  await expect(diagram.locator("[data-rays]")).not.toHaveAttribute(
    "d",
    original,
  );
  const corners = await page.locator("#camera-print").evaluate((print) => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(print).transform);
    return [-1, 1].map((side) => {
      const result = new DOMPoint(
        (side * print.offsetWidth) / 2,
        1,
      ).matrixTransform(matrix);
      return result.y / result.w;
    });
  });
  const sine = Math.sin((32 * Math.PI) / 180);
  expect(corners[0]).toBeCloseTo(3.6 / (3.6 - sine), 4);
  expect(corners[1]).toBeCloseTo(3.6 / (3.6 + sine), 4);
  await slider.press("Home");
  await expect(slider).toHaveValue("-32");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("-31");
  await level.click();
  await expect(slider).toHaveValue("0");
  await expect(slider).toBeFocused();
  await expect(diagram.locator("[data-rays]")).toHaveAttribute("d", original);
  const surface = page.locator("#print-window");
  await surface.scrollIntoViewIfNeeded();
  const box = await surface.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + box.width / 4, y, { steps: 4 });
  await page.mouse.up();
  await expect(slider).toHaveValue("16");
  await expect(diagram).toHaveAttribute("aria-label", /16 degrees/);
});
test("the full photograph preserves its framing and restores keyboard focus", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".solo-masthead img")).toHaveCount(0);
  const thumbnail = page.locator(".cover-portrait img");
  const printBox = await thumbnail.boundingBox();
  expect(printBox.width).toBeGreaterThan(240);
  expect(printBox.y).toBeGreaterThan(0);
  expect(printBox.y).toBeLessThan(page.viewportSize().height * 0.6);
  const link = page.getByRole("link", { name: "Full photo" });
  await link.click();
  const dialog = page.getByRole("dialog", {
    name: "Full studio photograph of Nikola",
  });
  await expect(dialog).toBeVisible();
  const img = dialog.locator("img");
  await img.evaluate((el) => el.decode());
  const size = await img.evaluate((el) => [el.naturalWidth, el.naturalHeight]);
  expect(size[0]).toBeGreaterThanOrEqual(1000);
  expect(size[1]).toBeGreaterThan(size[0]);
  await expect(thumbnail).toHaveAttribute("srcset", new RegExp(size[0] + "w$"));
  const fitted = await img.boundingBox();
  expect(fitted.width / fitted.height).toBeCloseTo(size[0] / size[1], 2);
  expect(fitted.height).toBeLessThan(page.viewportSize().height);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(link).toBeFocused();
});
test("geometry and booking demos exercise failure and recovery", async ({
  page,
}) => {
  await page.goto("/work/geometry-engine/");
  await page.getByRole("button", { name: "Parallel", exact: true }).click();
  await expect(page.locator("#line-result")).toContainText("no intersection");
  await page.getByRole("button", { name: "Coincident", exact: true }).click();
  await expect(page.locator("#line-result")).toContainText("infinitely many");
  await page.goto("/work/eventy/");
  await page.locator("#seat-batch").fill("A1, A1");
  await page.locator('[data-seat="B2"]').click();
  await expect(page.locator("#seat-batch")).toHaveValue("A1, A1, B2");
  await expect(page.locator("#seat-result")).toContainText("appears twice");
  await page.locator("#seat-batch").fill("A1");
  await expect(page.locator("#seat-result")).toHaveText("1 seat selected.");
  await page.locator("#seat-batch").fill("A1, C3");
  await page.getByRole("button", { name: "Reserve seats" }).click();
  await expect(page.locator("#seat-result")).toContainText(
    "Inventory unchanged",
  );
  await expect(page.locator('[data-seat="A1"]')).toBeEnabled();
  await page.locator("#seat-batch").fill("A1, A2");
  await page.getByRole("button", { name: "Reserve seats" }).click();
  await expect(page.locator('[data-seat="A1"]')).toBeDisabled();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator('[data-seat="A1"]')).toBeEnabled();
});
test("API client reports real server errors and recovers", async ({ page }) => {
  await page.goto("/work/procurement-workbench/");
  for (const [preset, code] of [
    ["quantity", "409"],
    ["invalid", "422"],
    ["wrong", "404"],
    ["match", "200"],
  ]) {
    await page.locator("#api-preset").selectOption(preset);
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.locator("#api-status")).toContainText("HTTP " + code);
  }
});
test("clustering advances and resets", async ({ page }) => {
  await page.goto("/work/data-mining/");
  const before = Number(await page.locator("#inertia").textContent());
  await page.getByRole("button", { name: "Next iteration" }).click();
  expect(Number(await page.locator("#inertia").textContent())).toBeLessThan(
    before,
  );
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator("#iteration")).toHaveText("0");
});
for (const locale of ["", "/de"]) {
  test(`visible pages meet the automated WCAG checks in ${locale || "English"}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    for (const path of [
      "/",
      "/work/paper-trail/",
      "/accentmirror/",
      "/work/parallax/",
      "/work/keyframe/",
      "/work/geometry-engine/",
      "/work/eventy/",
      "/work/data-mining/",
      "/work/procurement-workbench/",
      "/engineering/concurrency/",
      "/engineering/precision/",
      "/engineering/structures/",
      "/resume/",
      "/files/",
      "/linkedin/",
    ]) {
      const url = locale + path;
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        url,
      ).toEqual([]);
    }
  });
}

test("only an exterior point increases the convex hull area", async ({
  page,
}, testInfo) => {
  await page.goto("/work/geometry-engine/");
  await page.getByRole("link", { name: "Try the geometry demo" }).click();
  await expect(page.locator(".hull-panel")).toHaveAttribute("open", "");
  const plot = page.locator("#hull-plot");
  const boundary = plot.locator("polygon");
  const info = page.locator("#hull-result");
  const add = page.getByRole("button", { name: "Add point", exact: true });
  const original = await boundary.getAttribute("points");
  const check = async (count, area) => {
    await expect(info).toHaveText(
      `${count} points · 6 hull vertices · area ${area}`,
    );
    await expect(plot.locator("circle")).toHaveCount(count);
  };
  await check(8, "45.00");

  // The center of the plot is inside the initial hull.
  if (testInfo.project.use.hasTouch) await plot.tap();
  else await plot.click();
  await check(9, "45.00");
  await expect(boundary).toHaveAttribute("points", original);

  // (9, 9) replaces (8, 7) on the hull. The vertex count stays at six.
  await add.click();
  await check(10, "52.50");
  await expect(boundary).not.toHaveAttribute("points", original);
  await page.getByRole("button", { name: "Remove last" }).click();
  await check(9, "45.00");
  await expect(boundary).toHaveAttribute("points", original);

  // Midpoint of the edge from (1, 2) to (5, 1).
  await page.locator("#hull-x").fill("3");
  await page.locator("#hull-y").fill("1.5");
  await add.click();
  await check(10, "45.00");
  await expect(boundary).toHaveAttribute("points", original);
  await add.click();
  await expect(info).toHaveText(
    "Duplicate ignored. 10 points · 6 hull vertices · area 45.00",
  );
  await expect(plot.locator("circle")).toHaveCount(10);
  await page.getByRole("button", { name: "Reset points" }).click();
  await check(8, "45.00");
  await expect(boundary).toHaveAttribute("points", original);
});

for (const locale of ["en", "de"]) {
  test(
    locale + " canvas clears, draws a fresh polygon and restores the sample",
    async ({ page }) => {
      const german = locale === "de";
      await page.goto(
        (german ? "/de" : "") + "/work/geometry-engine/#hull-plot",
      );
      const plot = page.locator("#hull-plot");
      const clear = page.getByRole("button", {
        name: german ? "Alle Punkte entfernen" : "Remove all points",
        exact: true,
      });
      const last = page.locator("#hull-undo");
      const result = page.locator("#hull-result");
      const x = page.locator("#hull-x");
      const y = page.locator("#hull-y");
      const enter = async (px, py) => {
        await x.fill(String(px));
        await y.fill(String(py));
        await y.press("Enter");
      };
      await expect(plot).toBeVisible();
      await clear.click();
      await expect(clear).toBeDisabled();
      await expect(last).toBeDisabled();
      await expect(plot.locator("polygon,polyline,circle")).toHaveCount(0);
      await expect(result).toHaveText(
        german
          ? "Punkte: 0 · Eckpunkte der Hülle: 0 · Flächeninhalt: 0,00"
          : "0 points · 0 hull vertices · area 0.00",
      );
      await enter(0, 0);
      await expect(clear).toBeEnabled();
      await expect(last).toBeEnabled();
      await expect(plot.locator("circle")).toHaveCount(1);
      await expect(plot.locator("polygon,polyline")).toHaveCount(0);
      await enter(4, 0);
      await enter(2, 0);
      await expect(plot.locator("polyline")).toHaveCount(1);
      await expect(plot.locator("polygon")).toHaveCount(0);
      await enter(0, 3);
      await expect(result).toHaveText(
        german
          ? "Punkte: 4 · Eckpunkte der Hülle: 3 · Flächeninhalt: 6,00"
          : "4 points · 3 hull vertices · area 6.00",
      );
      await enter(4, 3);
      await expect(result).toContainText(german ? "12,00" : "12.00");
      await enter(10.1, 10);
      await expect(plot.locator("circle")).toHaveCount(5);
      await clear.click();
      await page.locator("#hull-reset").click();
      await expect(plot.locator("circle")).toHaveCount(8);
      await expect(result).toContainText(german ? "45,00" : "45.00");
      await expect(x).toHaveValue("9");
      await expect(y).toHaveValue("9");
      const desktop = page.locator("#java-canvas");
      await expect(desktop.getByRole("heading")).toHaveText(
        german ? "Geometry Lab für den Desktop" : "Geometry Lab for desktop",
      );
      await expect(desktop.locator("code")).toContainText(
        "java -jar target/geometry-lab-1.0.0.jar --gui",
      );
      await expect(desktop.locator("a[download]")).toHaveAttribute(
        "href",
        "/downloads/geometry-engine.zip",
      );
      const preview = desktop.locator("img");
      await preview.scrollIntoViewIfNeeded();
      await expect
        .poll(() => preview.evaluate((img) => img.naturalWidth))
        .toBe(954);
      await page.setViewportSize({ width: 320, height: 680 });
      await expect(clear).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(321);
    },
  );
}

test.describe("Static fallback", () => {
  test.use({ javaScriptEnabled: false });
  test("core content, case studies, and downloads remain available without JavaScript", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Nikola",
    );
    await expect(page.locator(".mast .nav-resume")).toBeVisible();
    await page
      .getByRole("link", { name: "Geometry Engine", exact: true })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Geometry Engine",
    );
    await expect(
      page.getByRole("link", { name: "Download Java project" }),
    ).toHaveAttribute("href", "/downloads/geometry-engine.zip");
    await expect(
      page.getByRole("link", { name: "Download Java algorithms" }),
    ).toHaveAttribute("href", "/downloads/GeometryAlgorithms.java");
    const corner = page.locator("#move-corner");
    const reading = page.locator("#hull-measurements .hull-position:visible");
    await expect(
      reading.getByText("Vertices").locator("..").locator("strong"),
    ).toHaveText("3");
    await corner.check();
    await expect(reading.locator(".area-value")).toHaveText("12");
    await expect(
      reading.getByText("Vertices").locator("..").locator("strong"),
    ).toHaveText("4");
    await corner.uncheck();
    await expect(reading.locator(".area-value")).toHaveText("6");
  });
});

test("doubled text keeps the navigation, résumé and contact controls within reach", async ({
  page,
}) => {
  if (page.viewportSize().width === 390)
    await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  const menu = page.locator(".mobile-nav summary");
  await expect(menu).toBeInViewport();
  await expect(page.locator(".mast .nav-resume")).toBeInViewport();
  await menu.press("Enter");
  await page
    .getByRole("navigation", { name: "Mobile" })
    .getByRole("link", { name: "Contact", exact: true })
    .click();
  await expect(page.locator(".mail-link")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize().width,
  );
});

test("using a command from the portrait closes the photograph and exposes the destination", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const photoLink = page.locator("#full-photograph");
  await photoLink.click();
  await expect(page.locator("#photograph-dialog")).toBeVisible();
  await page.keyboard.press("Control+k");
  const input = page.locator("#palette-input");
  await expect(input).toBeFocused();
  await expect(page.locator("#photograph-dialog")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(photoLink).toBeFocused();
  await photoLink.click();
  await page.keyboard.press("Control+k");
  await input.fill("Contact Nikola");
  await input.press("Enter");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#contact .mail-link")).toBeInViewport();
});

test("the introduction links directly to the project evidence and contact details in both languages", async ({
  page,
}) => {
  for (const prefix of ["", "/de"]) {
    await page.goto(prefix + "/");
    const cover = page.locator(".recruiter-cover");
    const evidence = cover.locator(".results a");
    await expect(evidence.locator("strong")).toHaveText(
      prefix ? ["+107", "94,6×", "4.096"] : ["+107", "94.6×", "4,096"],
    );
    const routes = [
      "paper-trail/#contracts",
      "eventy/#performance",
      "keyframe/#experiment",
    ];
    for (const [index, path] of routes.entries()) {
      await expect(evidence.nth(index)).toHaveAttribute(
        "href",
        prefix + "/work/" + path,
      );
    }
    await expect(page.locator("#work .repo")).toHaveCount(8);
    const contacts = ".contact-links a";
    const links = await cover
      .locator(contacts)
      .evaluateAll((anchors) => anchors.map((a) => a.href));
    expect(links).toHaveLength(3);
    await page.goto(prefix + "/linkedin/");
    await expect(page.locator("script")).toHaveCount(0);
    expect(
      await page
        .locator("#overview " + contacts)
        .evaluateAll((anchors) => anchors.map((a) => a.href)),
    ).toEqual(links);
  }
});
