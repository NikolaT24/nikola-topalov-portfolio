import { test, expect } from "./fixture.mjs";

test("the printed surface rotates with keys and buttons and returns to the high-resolution still", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#overview .print-figure")).toHaveCount(0);
  await page.locator('[data-notebook="lab"] > summary').click();
  await page.locator(".surface-study > summary").click();
  const stage = page.getByRole("slider", { name: "Rotate the Möbius strip" });
  const canvas = page.locator("#strip-canvas");
  const still = page.locator(".strip-poster");
  await expect(still).toBeVisible();
  await expect(canvas).toBeHidden();
  await stage.press("ArrowRight");
  await expect(stage).toHaveAttribute("aria-valuenow", "23");
  await expect(canvas).toBeVisible();
  const drawn = await canvas.evaluate((el) => {
    const data = el
      .getContext("2d")
      .getImageData(0, 0, el.width, el.height).data;
    return data.some((value, i) => i % 4 === 3 && value > 0);
  });
  expect(drawn).toBe(true);
  await stage.press("ArrowLeft");
  await expect(still).toBeVisible();
  await page.getByRole("button", { name: "Turn strip right" }).click();
  await expect(stage).toHaveAttribute("aria-valuenow", "33");
  await stage.press("End");
  await expect(
    page.getByRole("button", { name: "Turn strip right" }),
  ).toBeDisabled();
  await stage.press("Home");
  await expect(stage).toHaveAttribute("aria-valuenow", "-90");
  await expect(
    page.getByRole("button", { name: "Turn strip left" }),
  ).toBeDisabled();
});

test("project focus and filtering keep the artwork, destination and accessible description in sync", async ({
  page,
}) => {
  await page.goto("/#work");
  const work = page.locator("#work");
  const outcomes = work.locator(".row-outcome");
  await expect(outcomes).toHaveCount(8);
  await expect(work.locator("[data-work-art][data-current]")).toHaveAttribute(
    "src",
    /\/media\/prints\/paper-trail\.svg/,
  );
  for (const outcome of await outcomes.all()) {
    await expect(outcome).toBeVisible();
  }
  await work.getByRole("button", { name: "Engineering", exact: true }).click();
  await expect(work.locator("[data-work-row]:visible h3")).toHaveText([
    "Paper Trail",
    "AccentMirror",
    "Parallax",
    "Keyframe",
    "Procurement Workbench",
    "Eventy",
    "Geometry Engine",
  ]);
  const mirror = work.locator('[data-work-row="accentmirror"]');
  const mic = mirror.getByRole("link", { name: "Try with your microphone" });
  await expect(mic).toHaveAttribute("href", "/accentmirror/");
  await mic.focus();
  await expect(work.locator("#feature-link")).toHaveAttribute(
    "href",
    /\/accentmirror\/$/,
  );
  await expect(work.locator("[data-work-art][data-current]")).toHaveAttribute(
    "src",
    /\/media\/accentmirror\.jpg/,
  );
  await expect(work.locator("#feature-caption")).toContainText(
    "Bulgarian question",
  );
  const geometry = work.getByRole("link", {
    name: "Geometry Engine",
    exact: true,
  });
  await geometry.focus();
  await expect(geometry).toHaveAccessibleDescription("Computational geometry");
  await expect(work.locator("#feature-link")).toHaveAttribute(
    "href",
    /\/work\/geometry-engine\/$/,
  );
  await expect(
    work.locator('[data-work-art="geometry-engine"]'),
  ).toHaveAttribute("data-current", "");
  await work.getByRole("button", { name: "Data", exact: true }).click();
  await expect(work.locator("[data-work-row]:visible h3")).toHaveText([
    "Paper Trail",
    "Data Mining Suite",
  ]);
  await expect(work.locator("#feature-caption")).toContainText("GR-118");
  const row = work.locator('[data-work-row="data-mining"]');
  await row.hover();
  await expect(work.locator("#feature-caption")).toContainText(
    "511 customers on each list",
  );
  const paperTrail = work.locator('[data-work-row="paper-trail"]');
  await paperTrail.hover();
  await expect(work.locator("#feature-caption")).toContainText("GR-118");
  await row
    .getByRole("link", { name: "Data Mining Suite", exact: true })
    .focus();
  // The browser can report a new hit target when keyboard focus scrolls the page.
  await paperTrail.dispatchEvent("pointerenter", { pointerType: "mouse" });
  await expect(work.locator("#feature-caption")).toContainText(
    "511 customers on each list",
  );
  await expect(row.locator(".row-outcome")).toContainText("ROC AUC (0.705)");
  await expect(work.locator("#feature-link")).toHaveAttribute(
    "href",
    /\/work\/data-mining\/$/,
  );
  const box = await row.boundingBox();
  await row.click({
    position: { x: Math.floor(box.width) - 6, y: Math.floor(box.height / 2) },
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Data Mining Suite",
  );
});

test("motion preferences immediately change native anchor scrolling", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const root = page.locator("html");
  // Deep links land immediately. Only an active in-page link opts into motion.
  await expect(root).toHaveCSS("scroll-behavior", "auto");
  if (await page.locator(".mobile-nav summary").isVisible())
    await page.locator(".mobile-nav summary").click();
  await page.getByRole("link", { name: "Projects", exact: true }).hover();
  await page.mouse.down();
  try {
    await expect(root).toHaveCSS("scroll-behavior", "smooth");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(root).toHaveCSS("scroll-behavior", "auto");
  } finally {
    await page.mouse.up();
  }
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator("#works-title")).toBeInViewport();
});

test.describe("printed fallback", () => {
  test.use({ javaScriptEnabled: false });
  test("the original art and renderer source are available without scripting", async ({
    page,
  }) => {
    await page.goto("/");
    const work = page.locator("#work");
    await expect(work.locator("[data-work-row]:visible")).toHaveCount(8);
    await expect(
      work.getByRole("group", { name: "Filter projects" }),
    ).toHaveCount(0);
    await work.locator(".invoice-demo summary").click();
    await expect(
      work.getByRole("link", { name: "Investigate the €49 discrepancy" }),
    ).toHaveAttribute("href", "/work/paper-trail/#decision");
    await expect(
      work.getByRole("link", { name: "Compare the searches" }),
    ).toHaveAttribute("href", "/work/paper-trail/#contracts");
    await expect(
      work.getByRole("link", { name: "Change the list size" }),
    ).toHaveAttribute("href", "/work/data-mining/#case-evidence");
    await expect(page.locator(".cover-portrait img")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Full photo" }),
    ).toHaveAttribute("href", /^\/media\/nikola-studio\.webp\?v=[a-f0-9]{12}$/);
    await page.locator('[data-notebook="lab"] > summary').click();
    await page.locator(".camera-derivation > summary").click();
    await expect(
      page.getByRole("img", { name: /Calibration sheet with a square grid/ }),
    ).toBeVisible();
    await expect(page.locator("#camera-plan")).toBeVisible();
    await expect(page.locator("#print-tilt")).toBeHidden();
    await page.locator(".surface-study > summary").click();
    await expect(page.locator(".strip-poster")).toBeVisible();
    await expect(
      page.getByRole("slider", { name: "Rotate the Möbius strip" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Read the Möbius renderer source" }),
    ).toHaveAttribute("href", "/source/strip.ts");
    await expect(
      page.getByRole("button", { name: "Turn strip right" }),
    ).toBeHidden();
  });
});

test("a slow route module never drops the first client-count selection", async ({
  page,
}) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/js/entries/race.js", async (route) => {
    await gate;
    await route.fallback();
  });
  await page.goto("/engineering/concurrency/", { waitUntil: "commit" });
  const clients = page.locator("#race-clients");
  try {
    await expect(clients).toBeDisabled();
  } finally {
    release();
  }
  await clients.selectOption("4");
  await expect(page.locator("#schedule-total")).toHaveText("—");
  await expect(page.locator("#explore-clients")).toHaveText("4 clients");
});

test("the notebook opens from navigation and its technical map works by keyboard", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#work");
  const nav = page.getByRole("navigation", { name: "Primary" });
  const projects = nav.getByRole("link", { name: "Projects", exact: true });
  await expect(nav.getByRole("link")).toHaveText([
    "Projects",
    "Experience",
    "Notebook",
    "Contact",
  ]);
  const notebook = nav.getByRole("link", { name: "Notebook", exact: true });
  await expect(projects).toHaveAttribute("aria-current", "location");
  await notebook.focus();
  await notebook.press("Enter");
  await expect(page).toHaveURL(/#notebook$/);
  await expect(notebook).toHaveAttribute("aria-current", "location");
  await expect(page.locator("#notebook")).toBeFocused();
  const map = page.locator('[data-notebook="map"]');
  const summary = map.locator(":scope > summary");
  await expect(summary).toContainText("Technical map");
  await summary.focus();
  await summary.press("Enter");
  await expect(map.locator("#map")).toBeVisible();
  await summary.press("Space");
  await expect(map.locator("#map")).toBeHidden();
  await page.goBack();
  await expect(projects).toHaveAttribute("aria-current", "location");
});

test("mobile keyboard users return to the menu after closing its command palette", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("/");
  const menu = page.locator(".mobile-nav summary");
  await menu.focus();
  await menu.press("Enter");
  await page.locator(".mobile-nav [data-open]").click();
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});

test("the current case chapter stays within reach on a laptop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/work/eventy/#performance");
  const chapters = page.getByRole("navigation", {
    name: "Case study sections",
  });
  await expect(
    chapters.getByRole("link", { name: "Benchmark" }),
  ).toHaveAttribute("aria-current", "location");
  const architecture = chapters.getByRole("link", { name: "Architecture" });
  await architecture.click();
  await expect(architecture).toHaveAttribute("aria-current", "location");
  await expect(page.locator("#architecture")).toBeFocused();
  const heading = await page.locator("#architecture h2").boundingBox();
  const nav = await chapters.boundingBox();
  const mast = await page.locator(".mast").boundingBox();
  expect(nav.y).toBeGreaterThanOrEqual(mast.height - 1);
  expect(nav.y).toBeLessThanOrEqual(mast.height + 1);
  expect(heading.y).toBeGreaterThanOrEqual(nav.y + nav.height);
});

test("mobile navigation keeps its final action reachable in a short viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 667, height: 300 });
  await page.goto("/");
  await page.locator(".mobile-nav summary").click();
  const menu = page.getByRole("navigation", { name: "Mobile" });
  const bounds = await menu.boundingBox();
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(300);
  const search = menu.getByRole("button", { name: "Command palette" });
  await search.click();
  const input = page.getByRole("combobox");
  await expect(input).toBeFocused();
  await input.fill("no command matches this");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page.locator("#palette-feedback")).toHaveText(
    "No matching commands.",
  );
  await input.fill("github");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("option", { name: /github/i })).toBeVisible();
});

test("masthead and command palette keep the visitor's map and page state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?view=full&route=ui&topic=swing#map");
  const map = page.locator('[data-notebook="map"]');
  await expect(
    map.locator('[data-concept="swing"][aria-pressed="true"]'),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page).toHaveURL(/\?view=full&route=ui&topic=swing#work$/);
  await expect(map).toHaveAttribute("open", "");

  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox");
  await input.fill("Contact Nikola");
  await input.press("Enter");
  await expect(page).toHaveURL(/\?view=full&route=ui&topic=swing#contact$/);
  await page.goBack();
  await expect(page).toHaveURL(/\?view=full&route=ui&topic=swing#work$/);
  await expect(map).toHaveAttribute("open", "");
});
