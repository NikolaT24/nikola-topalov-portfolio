import { test, expect } from "./fixture.mjs";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
});

const readAt = (locator, fraction) =>
  locator.evaluate((node, at) => {
    const { top } = node.getBoundingClientRect();
    window.scrollBy({ top: top - innerHeight * at, behavior: "instant" });
  }, fraction);

const property = (locator, name) =>
  locator.evaluate((node, key) => node.style.getPropertyValue(key), name);

for (const lang of ["", "/de"]) {
  test(`project prints follow the reader in both directions in ${lang || "English"}`, async ({
    page,
  }) => {
    await page.goto(lang + "/#work");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".index-feature")).toHaveAttribute(
      "data-indexed",
      "",
    );
    const feature = page.locator("#feature-link");
    const rows = page.locator("[data-work-row]");
    await expect(rows).toHaveCount(8);
    for (const id of [
      "paper-trail",
      "accentmirror",
      "parallax",
      "keyframe",
      "eventy",
      "data-mining",
      "geometry-engine",
      "paper-trail",
    ]) {
      const row = page.locator(`[data-work-row="${id}"]`);
      await readAt(row, 0.31);
      const path =
        lang + (id === "accentmirror" ? "/accentmirror/" : "/work/" + id + "/");
      await expect(row.locator("h3 a")).toHaveAttribute("href", path);
      if (await feature.isVisible()) {
        // Both absolute and relative hrefs must resolve to this exact public URL.
        await expect(feature).toHaveJSProperty(
          "href",
          new URL(path, page.url()).href,
        );
        await expect(row).toHaveAttribute("data-current", "");
        await expect(feature.locator("[data-current]")).toHaveAttribute(
          "data-work-art",
          id,
        );
        await expect(feature).toHaveAccessibleName(
          lang ? /Fallstudie/ : /case study/,
        );
      } else {
        const image = row.locator(".index-thumb");
        await expect(image).toBeInViewport();
        await expect
          .poll(() => image.evaluate((img) => img.naturalWidth))
          .toBeGreaterThan(0);
        const ratio = await image.evaluate(
          (img) => img.offsetWidth / img.parentElement.clientWidth,
        );
        expect(ratio).toBeGreaterThan(0.95);
      }
    }
    await page.locator('[data-filter="data"]').click();
    await expect(page.locator("[data-work-row]:visible")).toHaveCount(2);
    const data = page.locator('[data-work-row="data-mining"]');
    if (await feature.isVisible()) {
      // Reproduce a pointer move in the same frame as the scroll that brought
      // the row under the mouse, without relying on the speed of this machine.
      await data.evaluate(async (row) => {
        const top = row.getBoundingClientRect().top;
        window.scrollBy({ top: top - innerHeight * 0.63, behavior: "instant" });
        row.dispatchEvent(
          new PointerEvent("pointermove", {
            bubbles: true,
            pointerType: "mouse",
            movementX: 12,
          }),
        );
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      });
      await expect(data).toHaveAttribute("data-current", "");
      await readAt(data, 0.72);
      await expect(
        page.locator('[data-work-row="paper-trail"]'),
      ).toHaveAttribute("data-current", "");
    }
    await readAt(data, 0.3);
    if (await feature.isVisible()) {
      await expect(feature).toHaveJSProperty(
        "href",
        new URL(lang + "/work/data-mining/", page.url()).href,
      );
      await expect(page.locator("#feature-caption")).toContainText("511");
      await expect(page.locator(".index-feature")).toHaveCSS(
        "--print-count",
        "2",
      );
    }
    await data.locator("h3 a").focus();
    await expect(data.locator("h3 a")).toBeFocused();
    if (await feature.isVisible()) {
      // Moving the still-focused row offscreen releases the print. Bringing
      // it back above the fold must restore the link even after a mouse click.
      const paper = page.locator('[data-work-row="paper-trail"]');
      await readAt(paper, 0.86);
      await expect(paper).toHaveAttribute("data-current", "");
      await readAt(data, 0.64);
      await expect(data).toHaveAttribute("data-current", "");
      await expect(data.locator("h3 a")).toBeFocused();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  });
}

test("only the desktop cover turns on scroll and the timeline follows the reader", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const plate = page.locator("#about-reveal");
  const phase = page.locator("#about-progress");
  await expect(phase).toHaveValue("0");
  const curve = () =>
    plate.evaluate((node) => getComputedStyle(node, "::before").transform);
  const initial = await curve();
  if (await page.locator("#feature-link").isVisible()) {
    await page.evaluate(() => window.scrollTo(0, 200));
    await expect.poll(curve).not.toBe(initial);
  } else {
    const first = page.locator(".index-thumb").first();
    // Sample the handoff while the first print is entering the viewport.
    for (const fraction of [0.94, 0.74, 0.52, 0.84]) {
      await readAt(first, fraction);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await expect(first).toBeInViewport();
      expect(await curve()).toBe(initial);
      expect(await property(plate, "--unwind")).toBe("");
      await expect(first).toHaveCSS("clip-path", "none");
      await expect(first).toHaveCSS("animation-name", "none");
      await expect(page.locator(".index-link").first()).toHaveCSS(
        "animation-name",
        "none",
      );
    }
  }
  await expect(phase).toHaveValue("0");
  const dates = page.locator("#profile .timeline li");
  await readAt(dates.first(), 0.76);
  await expect(dates.first()).toHaveAttribute("data-inked", "false");
  await readAt(dates.nth(1), 0.52);
  await expect(dates.first()).toHaveAttribute("data-inked", "true");
  await expect(dates.last()).toHaveAttribute("data-inked", "false");
  await expect.poll(() => property(dates.first(), "--trace")).toBe("1.0000");
  const top = await page.evaluate(() => scrollY);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => property(plate, "--unwind")).toBe("");
  await expect.poll(() => property(dates.first(), "--trace")).toBe("");
  await expect(dates.first()).not.toHaveAttribute("data-inked");
  expect(await page.evaluate(() => scrollY)).toBe(top);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(dates.first()).toHaveAttribute("data-inked", "true");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(curve).toBe(initial);
  await expect(dates.first()).toHaveAttribute("data-inked", "false");
});

test("the horizon follows scroll and respects reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const work = page.locator("#work");
  const style = (property) =>
    work.evaluate(
      (element, key) =>
        getComputedStyle(element, "::before").getPropertyValue(key),
      property,
    );
  await readAt(work, 0.79);
  expect(await style("background-image")).toContain("horizon.svg");
  if (await page.evaluate(() => CSS.supports("animation-timeline: view()"))) {
    await expect.poll(() => style("transform")).not.toBe("none");
    const start = await style("transform");
    await readAt(work, 0.27);
    await expect.poll(() => style("transform")).not.toBe(start);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => style("animation-name")).toBe("none");
  expect(await style("transform")).toBe("none");
});

test("the portrait frame fits the viewport and returns focus on close", async ({
  page,
}, testInfo) => {
  const link = page.locator("#full-photograph");
  const dialog = page.locator("#photograph-dialog");
  const mat = dialog.locator(".full-print-mat");
  const close = dialog.locator("[data-close-photo]");
  const checkFrame = async () => {
    await expect(mat).toBeInViewport({ ratio: 0.99 });
    await expect(mat.locator("img")).toBeInViewport({ ratio: 0.99 });
    await expect(close).toBeInViewport({ ratio: 0.99 });
    await expect(mat).toHaveCSS("border-top-width", "1px");
    const accent = await page
      .locator(".recruiter-primary")
      .evaluate((button) => getComputedStyle(button).backgroundColor);
    await expect(mat).toHaveCSS("border-top-color", accent);
    await expect(mat.locator(".full-print-foot > span")).toHaveCSS(
      "color",
      accent,
    );
    await expect(dialog).toHaveCSS("opacity", "1");
    await expect(mat).toHaveCSS("animation-name", "none");
  };
  await page.goto("/");
  if (testInfo.project.use.hasTouch) await link.tap();
  else await link.click();
  await checkFrame();
  await close.click();
  await expect(dialog).toBeHidden();
  await expect(link).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await link.press("Enter");
  await checkFrame();
  expect(await dialog.evaluate((node) => node.getAnimations().length)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(link).toBeFocused();

  if (testInfo.project.name === "mobile") {
    for (const edition of ["/", "/de/"]) {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(edition);
      await link.tap();
      await checkFrame();
      await page.setViewportSize({ width: 568, height: 320 });
      await checkFrame();
      await close.tap();
      await expect(dialog).toBeHidden();
    }
  }
});

test("opening the portrait keeps the page still and hands focus to search", async ({
  page,
}) => {
  await page.goto("/");
  const photo = page.locator("#full-photograph");
  await photo.click();
  const root = page.locator("html");
  await expect(root).toHaveCSS("overflow-y", "hidden");
  const position = await page.evaluate(() => scrollY);
  await page.mouse.move(2, 2);
  await page.mouse.wheel(0, 250);
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Control+k");
  await expect(page.locator("#palette-input")).toBeFocused();
  await expect(page.locator("#photograph-dialog")).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await page.keyboard.press("Escape");
  await expect(photo).toBeFocused();
  await expect(root).not.toHaveCSS("overflow-y", "hidden");
});

test("reflow after expanding a chapter preserves the footer and native history", async ({
  page,
}) => {
  await page.goto("/#notebook");
  const summary = page.locator('[data-notebook="lab"] > summary');
  await summary.click();
  const contact = page.locator("#contact");
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect.poll(() => property(contact, "--return")).toBe("1.0000");
  await expect(contact.locator(".mail-link")).toBeInViewport();
  await summary.click();
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect.poll(() => property(contact, "--return")).toBe("1.0000");
  await expect(contact.locator(".mail-link")).toBeInViewport();
  await expect(page).toHaveURL(/#notebook$/);
});

test("the portrait and projects work before the notebook code downloads", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      /\/(home-tools|home-client|atlas-client|lab|turn-print)\.js$/.test(path)
    )
      requests.push(path.split("/").pop());
  });
  await page.goto("/de/");
  await page.locator("#about-progress").press("End");
  await expect(page.locator("#about-reveal")).toHaveAttribute(
    "data-phase",
    "biography",
  );
  await page.locator("#about-progress").press("Home");
  await page.locator('[data-filter="data"]').click();
  await expect(page.locator("[data-work-row]:visible")).toHaveCount(2);
  expect(requests).toEqual([]);

  const bench = page.locator('[data-notebook="bench"]');
  await bench.locator("summary").click();
  await bench.locator('[data-home-option="1"]').click();
  await expect(bench.locator('[data-home-option="1"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await bench.locator("summary").click();
  await bench.locator("summary").click();
  await expect(bench.locator('[data-home-option="1"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(requests.sort()).toEqual(["home-client.js", "home-tools.js"]);
});

test("height-only resizes reuse section positions while scrolling into the projects", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const firstProject = page.locator("[data-work-row]").first();
  await readAt(firstProject, 0.9);
  await expect(firstProject).toBeInViewport();
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  await settle();
  const start = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => {
    window.sectionReads = 0;
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      if (
        this.matches(
          "#work, [data-work-row], #profile, #notebook, #contact, .timeline li",
        )
      )
        window.sectionReads++;
      return rect.call(this);
    };
  });
  const { width, height } = page.viewportSize();
  for (const delta of [16, 32, 48, 16, 0]) {
    await page.evaluate(() =>
      window.scrollBy({ top: 20, behavior: "instant" }),
    );
    await page.setViewportSize({ width, height: height + delta });
    await settle();
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(start + 100);
  expect(await page.evaluate(() => window.sectionReads)).toBe(0);
  await expect(page.locator("#about-progress")).toHaveValue("0");

  // A width change can reflow the project list and must invalidate the cache.
  await page.setViewportSize({ width: width - 32, height });
  await expect
    .poll(() => page.evaluate(() => window.sectionReads))
    .toBeGreaterThan(0);
});
