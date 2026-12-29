import { test, expect } from "./fixture.mjs";

const editions = [
  ["/", "About me"],
  ["/de/", "Über mich"],
];

test.describe("interactive portrait", () => {
  test.use({ reducedMotion: "reduce" });

  for (const [path, title] of editions) {
    test(`${title} can be read and dismissed without dragging`, async ({
      page,
    }, testInfo) => {
      await page.goto(path);
      const reveal = page.locator("#about-reveal");
      const button = reveal.locator("#about-toggle");
      const biography = reveal.locator("#about-biography");
      await expect(button).toHaveAccessibleName(title);
      await expect(reveal).toHaveAttribute("data-phase", "portrait");
      await expect(biography).toHaveAttribute("inert", "");
      const toggle = async () => {
        if (testInfo.project.use.hasTouch) await button.tap();
        else await button.press("Enter");
      };

      await toggle();
      await expect(button).toHaveAttribute("aria-expanded", "true");
      await expect(reveal).toHaveAttribute("data-phase", "biography");
      await expect(biography).toBeVisible();
      await expect(biography).toHaveAttribute("aria-hidden", "false");
      await expect(biography).not.toHaveAttribute("inert", "");
      if (!testInfo.project.use.hasTouch)
        await expect(reveal.locator("#about-title")).toBeFocused();
      await expect(biography).toContainText(/\S.{45}/s);
      await expect(reveal.locator("#about-progress")).toHaveValue("100");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);

      await toggle();
      await expect(reveal).toHaveAttribute("data-phase", "portrait");
      await expect(button).toHaveAttribute("aria-expanded", "false");
      await expect(button).toHaveAccessibleName(title);
      await expect(reveal.locator("#about-progress")).toHaveValue("0");
    });
  }

  test("long German copy stays inside the portrait on narrow screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/de/");
    const reveal = page.locator("#about-reveal");
    await reveal.locator("#about-toggle").click();
    await expect(reveal).toHaveAttribute("data-phase", "biography");
    const stage = await reveal.locator(".about-stage").boundingBox();
    const sheet = await reveal.locator("#about-biography").boundingBox();
    expect(sheet.x).toBeGreaterThanOrEqual(stage.x);
    expect(sheet.x + sheet.width).toBeLessThanOrEqual(
      stage.x + stage.width + 1,
    );
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(
      stage.y + stage.height + 1,
    );
    expect(
      await reveal
        .locator("#about-biography")
        .evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
    ).toBe(true);
  });

  test("keyboard focus lands on the visible biography even on short screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 360 });
    await page.goto("/de/");
    const toggle = page.locator("#about-toggle");
    const title = page.locator("#about-title");
    // The localized module exposes this control after its handlers are ready.
    await expect(toggle).toBeVisible();
    await toggle.press("Enter");
    await expect(title).toBeFocused();
    await expect(title).toBeInViewport({ ratio: 0.99 });
    const header = await page.locator(".mast").boundingBox();
    expect((await title.boundingBox()).y).toBeGreaterThanOrEqual(
      header.y + header.height - 1,
    );
  });

  test("the slider starts and finishes at the edges of the portrait", async ({
    page,
  }, testInfo) => {
    await page.goto("/");
    const slider = page.locator("#about-progress");
    const track = page.locator(".about-track");
    await expect(slider).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await slider.scrollIntoViewIfNeeded();
    const stage = await page.locator(".about-stage").boundingBox();
    const bar = await track.boundingBox();
    expect(Math.abs(bar.x - stage.x)).toBeLessThan(1);
    expect(Math.abs(bar.x + bar.width - stage.x - stage.width)).toBeLessThan(1);
    const fill = () =>
      track.evaluate(
        (node) => new DOMMatrix(getComputedStyle(node, "::after").transform).a,
      );
    // Exercise both the exact boundary and the last pixel inside the rail.
    for (const inset of [0, 1]) {
      for (const edge of [1, 0]) {
        const x = stage.x + (edge ? stage.width - inset : inset);
        const y = bar.y + bar.height / 2;
        if (inset && testInfo.project.use.hasTouch)
          await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await expect(slider).toHaveValue(String(edge * 100));
        await expect.poll(fill).toBe(edge);
        await expect(page.locator("#about-reveal")).toHaveAttribute(
          "data-phase",
          edge ? "biography" : "portrait",
        );
      }
    }
  });

  test("the slider supports intermediate positions and both keyboard endpoints", async ({
    page,
  }) => {
    await page.goto("/");
    const reveal = page.locator("#about-reveal");
    const slider = reveal.getByRole("slider");
    await expect(slider).toHaveAccessibleName(/\S/);
    await slider.focus();
    await slider.press("ArrowRight");
    await expect(reveal).toHaveAttribute("data-phase", "dissolve");
    await expect(reveal.locator(".about-grains")).toBeHidden();
    const partial = Number(await slider.inputValue());
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(100);
    await slider.press("End");
    await expect(reveal).toHaveAttribute("data-phase", "biography");
    await expect(slider).toBeFocused();
    await slider.press("Home");
    await expect(reveal).toHaveAttribute("data-phase", "portrait");
    await expect(slider).toHaveValue("0");
  });
});

test.describe("basic HTML portrait", () => {
  test.use({ javaScriptEnabled: false });

  test("the biography opens with JavaScript disabled", async ({ page }) => {
    await page.goto("/de/");
    const fallback = page.locator("#about-fallback");
    const summary = fallback.locator("summary");
    await expect(summary).toHaveText("Über mich");
    await expect(page.locator("#about-progress")).toBeHidden();
    await summary.focus();
    await summary.press("Enter");
    await expect(fallback).toHaveAttribute("open", "");
    await expect(fallback).toContainText(/\S.{45}/s);
    await summary.press("Enter");
    await expect(fallback).not.toHaveAttribute("open", "");
  });
});

test.describe("pixel rendering", () => {
  test.use({ reducedMotion: "no-preference" });

  test("tabbing during either transition skips the outgoing link", async ({
    page,
  }) => {
    await page.goto("/");
    const toggle = page.locator("#about-toggle");
    await toggle.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.locator(".about-experience")).toBeFocused();
    await expect(page.locator("#about-progress")).toHaveValue("100");
    await page.keyboard.press("Shift+Tab");
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.locator("#full-photograph")).toBeFocused();
    await expect(page.locator("#about-progress")).toHaveValue("0");
  });

  test("the middle of the slider draws visible grains and clears part of the portrait", async ({
    page,
  }) => {
    await page.goto("/");
    const reveal = page.locator("#about-reveal");
    const slider = reveal.getByRole("slider");
    await expect(slider).toBeVisible();
    await slider.scrollIntoViewIfNeeded();
    const box = await slider.boundingBox();
    await slider.click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(reveal).toHaveAttribute("data-phase", "dissolve");
    await expect
      .poll(() =>
        reveal.locator("canvas.about-grains").evaluate((canvas) => {
          const ctx = canvas.getContext("2d");
          if (!ctx || !canvas.width || !canvas.height) return false;
          const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          let visible = false,
            transparent = false;
          for (let alpha = 3; alpha < data.length; alpha += 4 * 13) {
            visible ||= data[alpha] > 16;
            transparent ||= data[alpha] === 0;
            if (visible && transparent) return true;
          }
          return false;
        }),
      )
      .toBe(true);
  });

  test("dragging in either direction keeps the track still and the biography synchronized", async ({
    page,
  }) => {
    await page.goto("/");
    const slider = page.locator("#about-progress");
    await slider.scrollIntoViewIfNeeded();
    const rect = await slider.boundingBox();
    const y = rect.y + rect.height / 2;
    const at = (part) => rect.x + 15 + (rect.width - 30) * part;
    await page.mouse.move(at(0), y);
    await page.mouse.down();
    try {
      for (const fraction of [0.55, 0.83, 0.55]) {
        await page.mouse.move(at(fraction), y, { steps: 8 });
        await expect
          .poll(async () =>
            Math.abs(Number(await slider.inputValue()) / 100 - fraction),
          )
          .toBeLessThan(0.03);
        await expect
          .poll(async () =>
            Math.abs((await slider.boundingBox()).width - rect.width),
          )
          .toBeLessThan(1);
        const [title, first, second, link] = await page
          .locator("#about-biography > *")
          .evaluateAll((nodes) =>
            nodes.map((node) => Number(getComputedStyle(node).opacity)),
          );
        expect(title).toBeGreaterThanOrEqual(first);
        expect(first).toBeGreaterThanOrEqual(second);
        expect(second).toBeGreaterThanOrEqual(link);
      }
    } finally {
      await page.mouse.up();
    }
    await slider.press("End");
    await expect(page.locator("#about-reveal")).toHaveAttribute(
      "data-phase",
      "biography",
    );
    await slider.press("Home");
    await expect(page.locator("#about-reveal")).toHaveAttribute(
      "data-phase",
      "portrait",
    );
  });

  test("the biography is reachable when 2D canvas is unavailable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return type === "2d" ? null : original.call(this, type, ...rest);
      };
    });
    await page.goto("/");
    const reveal = page.locator("#about-reveal");
    await reveal.locator("#about-toggle").click();
    await expect(reveal).toHaveAttribute("data-phase", "biography");
    await expect(
      reveal.getByRole("heading", { name: "How I work" }),
    ).toBeVisible();
    await expect(
      reveal.getByRole("link", { name: "View my experience" }),
    ).toHaveAttribute("href", "#profile");
  });
});
