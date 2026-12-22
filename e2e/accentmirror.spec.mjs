import { test, expect } from "./fixture.mjs";

test("the guided question runs locally and can be cleared in both languages", async ({
  page,
}) => {
  const writes = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  for (const prefix of ["", "/de"]) {
    await page.goto(prefix + "/accentmirror/");
    await expect(page.locator("#am-record")).toBeEnabled();
    await expect(page.locator("#am-results")).toBeHidden();
    await page.locator("#am-sample").click();
    const pitch = page.locator('[data-clip="pitch"]');
    await expect(pitch).toHaveAttribute("aria-pressed", "true");
    const player = page.locator("#am-player");
    await expect(player).toHaveAttribute("src", /^blob:/);
    await expect
      .poll(() => player.evaluate((el) => el.duration))
      .toBeGreaterThan(1);
    for (const choice of ["bg", "en", "pitch"]) {
      await page.locator('[data-clip="' + choice + '"]').click();
      await expect
        .poll(() => player.evaluate((el) => el.readyState))
        .toBeGreaterThanOrEqual(2);
    }
    await page.locator("#am-clear").click();
    await expect(player).not.toHaveAttribute("src", /.+/);
    await expect(page.locator("#am-results")).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  expect(writes).toEqual([]);
});

test("capture the synthetic question through the real audio worklet", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.opened = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      window.opened++;
      const context = (window.voiceSource = new AudioContext());
      await context.resume();
      const clip = context.createBufferSource();
      clip.buffer = await context.decodeAudioData(
        await (await fetch("/voice/4.mp3")).arrayBuffer(),
      );
      const bus = context.createMediaStreamDestination();
      clip.connect(bus);
      window.micTrack = bus.stream.getTracks()[0];
      window.startQuestion = () => clip.start();
      clip.onended = () => {
        window.questionFinished = true;
      };
      return bus.stream;
    };
  });
  const writes = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  await page.goto("/accentmirror/");
  expect(await page.evaluate(() => window.opened)).toBe(0);
  const record = page.locator("#am-record");
  await record.click();
  await expect(page.locator("#am-tracking")).toBeVisible();
  await page.evaluate(() => window.startQuestion());
  await page.waitForFunction(() => window.questionFinished);
  await record.click();
  await expect(page.locator('[data-clip="pitch"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => window.micTrack.readyState)).toBe("ended");
  await page.evaluate(() => window.voiceSource.close());
  await page.locator("#am-clear").click();
  await record.click();
  await expect(page.locator("#am-tracking")).toBeVisible();
  await page.locator("#am-clear").click();
  expect(await page.evaluate(() => window.micTrack.readyState)).toBe("ended");
  await page.evaluate(() => window.voiceSource.close());
  await expect(page.locator("#am-results")).toBeHidden();
  expect(writes).toEqual([]);
});

test("a denied microphone leaves file import and samples available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.goto("/accentmirror/");
  await page.locator("#am-record").click();
  await expect(page.locator("#am-status")).toContainText(
    "Microphone unavailable",
  );
  await expect(page.locator("#am-sample")).toBeEnabled();
  await page.locator("#am-file").setInputFiles("public/voice/4.mp3");
  await expect(page.locator('[data-clip="pitch"]')).toBeVisible();
});
