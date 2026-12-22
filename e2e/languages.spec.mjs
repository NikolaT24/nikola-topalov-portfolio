import { test, expect } from "./fixture.mjs";
import worker from "../dist/server/index.js";

const paths = [
  "/",
  "/resume/",
  "/work/eventy/",
  "/work/paper-trail/",
  "/accentmirror/",
  "/work/parallax/",
  "/work/keyframe/",
  "/work/geometry-engine/",
  "/work/procurement-workbench/",
  "/work/data-mining/",
  "/engineering/concurrency/",
  "/engineering/precision/",
  "/engineering/structures/",
];

const locales = {
  en: { prefix: "", skip: "Skip to content" },
  de: { prefix: "/de", skip: "Zum Inhalt springen" },
};

test("English and German documents serve the selected language before client scripts run", async () => {
  for (const [locale, { prefix, skip }] of Object.entries(locales)) {
    const pdf = `/downloads/Nikola-Topalov-Resume${locale === "en" ? "" : "-" + locale}.pdf`;
    for (const path of paths) {
      // Inspect the origin's exact unexecuted response so a JS-only translation fails.
      const route = prefix + path;
      const response = await worker.fetch(
        new Request("https://portfolio.test" + route),
      );
      const html = await response.text();
      expect(response.status, route).toBe(200);
      expect(html, route).toContain(`<html lang="${locale}">`);
      expect(html, route).not.toMatch(/hreflang="bg"|bg_BG|\/bg\//);
      expect(html, route).toContain(`href="#main">${skip}</a>`);
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      expect(canonical, route).toBeDefined();
      expect(new URL(canonical).pathname, route).toBe(route);
      for (const [code, alternative] of Object.entries(locales)) {
        const target = new URL(alternative.prefix + path, canonical);
        expect(html, route).toContain(
          `<link rel="alternate" hreflang="${code}" href="${target.href}">`,
        );
        const pickerLink = `href="${alternative.prefix + path}" hreflang="${code}"`;
        expect(html, route).toContain(pickerLink);
      }
      expect(html, route).toContain(
        `class="nav-resume" href="${prefix}/resume/">`,
      );
      if (path === "/resume/") {
        expect(html, route).toContain(`href="${pdf}?view=inline&amp;v=`);
        expect(html, route).toContain(`class="cv-download" href="${pdf}?v=`);
      }
    }
    const lightPage = await worker.fetch(
      new Request("https://portfolio.test" + prefix + "/linkedin/"),
    );
    expect(await lightPage.text()).toContain(
      `class="resume" href="${prefix}/resume/">`,
    );
    const document = await worker.fetch(
      new Request("https://portfolio.test" + pdf),
    );
    expect(document.headers.get("content-type")).toBe("application/pdf");
    expect(
      Buffer.from(await document.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
  }
});

test("a language link activated directly retains the latest section", async ({
  page,
}) => {
  await page.goto("/?view=full");
  await page.evaluate(() => {
    // Assistive activation can send a click without a preceding pointerdown or focus.
    history.replaceState(history.state, "", "?view=full#profile");
    document.querySelector(".language-menu summary").click();
    document.querySelector('.language-menu a[hreflang="de"]').click();
  });
  await expect(page).toHaveURL(/\/de\/\?view=full#profile$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("language switch keeps the project, query, and fragment on a narrow phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const path = "/work/eventy/";
  const suffix = "?view=case#architecture";
  await page.goto(path + suffix);
  const picker = page.locator(".language-menu");
  for (const locale of ["de", "en"]) {
    await picker.locator("summary").click();
    const choice = picker.locator(`a[hreflang="${locale}"]`);
    await expect(choice).toBeVisible();
    await choice.click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === locales[locale].prefix + path &&
        url.search + url.hash === suffix,
    );
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("#architecture")).toBeAttached();
    const layout = await page.evaluate(async () => {
      // A cross-document transition can briefly include the scrollbar in its snapshot.
      await document.fonts.ready;
      await document.activeViewTransition?.finished;
      const availableWidth = document.documentElement.clientWidth;
      const controls = Array.from(
        document.querySelectorAll(
          ".mast .brand, .mast .nav-resume, .mast .command-trigger, .mast .mobile-nav summary, .mast .language-menu summary",
        ),
      )
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      return {
        overflow: document.documentElement.scrollWidth > availableWidth + 1,
        overlap: controls.some((a, index) =>
          controls
            .slice(index + 1)
            .some(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
            ),
        ),
        outside: controls.some(
          (r) => r.left < -1 || r.right > availableWidth + 1,
        ),
      };
    });
    expect(layout, locale).toEqual({
      overflow: false,
      overlap: false,
      outside: false,
    });
  }
});

for (const [locale, compare, decision] of [
  ["en", "paper trail compare", "decision paper trail"],
  ["de", "paper trail deutsch", "entscheidung paper trail"],
]) {
  test(`${locale}: Paper Trail palette jumps preserve the selected evidence, comparison and draft`, async ({
    page,
  }) => {
    const shared =
      locales[locale].prefix +
      "/work/paper-trail/?evidence=15&compare=delivery-before";
    await page.goto(shared + "#demo");
    const question = page.locator("#pt-input");
    await question.fill("PO-1042?");
    for (const [words, section] of [
      [compare, "translation"],
      [decision, "decision"],
    ]) {
      await page.keyboard.press("Control+k");
      const input = page.locator("#palette-input");
      await input.fill(words);
      const selected = page
        .locator("#palette-list")
        .getByRole("option", { selected: true });
      await expect(selected).toContainText("Paper Trail");
      await input.press("Enter");
      await expect(page).toHaveURL(shared + "#" + section);
      await expect(page.locator("#" + section)).toBeInViewport();
      await expect(question).toHaveValue("PO-1042?");
      await expect(
        page.locator('[name="compare-topic"][value="delivery"]'),
      ).toBeChecked();
      await expect(
        page.locator('[name="compare-stage"][value="before"]'),
      ).toBeChecked();
      await expect(page.locator("#decision-verdict")).toHaveAttribute(
        "data-state",
        "consistent",
      );
    }
  });
}

for (const [locale, search, atomic, result] of [
  ["en", "résumé", "Atomic claim", "Holds"],
  ["de", "Lebenslauf", "Atomare Reservierung", "Erfüllt"],
]) {
  test(`${locale}: localized controls, command search and PDF work together`, async ({
    page,
  }) => {
    const prefix = locales[locale].prefix;
    await page.goto(`${prefix}/#bench`);
    const atomicControl = page.getByRole("button", {
      name: atomic,
      exact: true,
    });
    await atomicControl.click();
    await expect(page.locator("#home-readout")).toContainText(result);
    await expect(page.locator("#home-announce")).toContainText(atomic + ".");
    await expect(page.locator("#home-announce")).toContainText(
      new RegExp(result, "iu"),
    );
    await expect(atomicControl).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Control+k");
    const searchBox = page.locator("#palette-input");
    await searchBox.fill(search);
    await expect(
      page.locator("#palette-list").getByRole("option", { selected: true }),
    ).toContainText(new RegExp(search, "iu"));
    await searchBox.press("Enter");
    await expect(page).toHaveURL((url) => url.pathname === `${prefix}/resume/`);
    const pdf = page.locator(".cv-inner .cv-download");
    await expect(pdf).toHaveAttribute(
      "href",
      new RegExp(
        `/downloads/Nikola-Topalov-Resume${locale === "en" ? "" : "-de"}\\.pdf(?:\\?|$)`,
      ),
    );
    const file = await pdf.evaluate(async (link) => {
      const response = await fetch(link.href);
      const bytes = new Uint8Array(await response.arrayBuffer());
      return [
        response.status,
        response.headers.get("content-type"),
        new TextDecoder().decode(bytes.slice(0, 5)),
      ];
    });
    expect(file).toEqual([200, "application/pdf", "%PDF-"]);
  });
}
