import { test, expect } from "./fixture.mjs";
import { wav } from "../public/voice/wav.mjs";

async function checkBars(page, prefix = "") {
  const panel = page.locator("#am-regional");
  await expect(panel).toBeVisible();
  for (const [region, label] of [
    ["us", prefix ? "Amerikanisches Englisch" : "American English"],
    ["uk", prefix ? "Britisches Englisch" : "British English"],
  ]) {
    const meter = panel.getByRole("meter", { name: label, exact: true });
    await expect(meter).toBeVisible();
    const percent = await meter.evaluate((el) => el.value);
    expect(percent).toBeGreaterThan(0);
    expect(percent).toBeLessThanOrEqual(100);
    await expect(meter).toHaveAttribute("aria-valuetext", percent + "%");
    await expect(panel.locator("#am-" + region + "-score")).toHaveText(
      percent + "%",
    );
    await expect(panel.locator("#am-" + region + "-parts")).toContainText(
      prefix ? "Rhythmus" : "Rhythm",
    );
  }
}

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
    await checkBars(page, prefix);
    await expect(page.locator("#am-source")).toHaveText(
      prefix ? "Synthetisches Beispiel" : "Synthetic sample",
    );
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
    await page.locator("#am-method summary").click();
    await expect(page.locator("#am-method")).toContainText(
      prefix ? "85 %" : "85%",
    );
    for (const [region, count] of [
      ["us", 2],
      ["uk", 4],
    ]) {
      const voices = page.locator(
        '#am-method [data-region="' + region + '"] button',
      );
      await expect(voices).toHaveCount(count);
      const points = await voices.locator("strong").allTextContents();
      const mean = Math.round(
        points.reduce((sum, score) => sum + parseInt(score, 10), 0) / count,
      );
      await expect(page.locator("#am-" + region + "-score")).toHaveText(
        mean + "%",
      );
    }
    for (const ref of await page.locator("[data-reference]").all()) {
      await ref.click();
      await expect(ref).toHaveAttribute("aria-pressed", "true");
      await expect(player).toHaveAttribute(
        "src",
        new RegExp(
          "/voice/" + (await ref.getAttribute("data-reference")) + "\\.mp3$",
        ),
      );
      await expect
        .poll(() => player.evaluate((el) => el.readyState))
        .toBeGreaterThanOrEqual(2);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.locator('[data-clip="en"]').click();
    await expect(player).toHaveAttribute("src", /^blob:/);
    await page.locator("#am-clear").click();
    await expect(page.locator("#am-regional")).toBeHidden();
    await expect(page.locator("#am-us-score")).toBeEmpty();
    await expect(page.locator("#am-uk-score")).toBeEmpty();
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
  await checkBars(page);
  await expect(page.locator("#am-source")).toHaveText("Your recording");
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
  await checkBars(page);
  await page.locator("#am-file").setInputFiles("public/voice/4-1.mp3");
  await expect(page.locator("#am-status")).toContainText("No reliable score");
  await expect(page.locator("#am-regional")).toBeHidden();
  await expect(page.locator("#am-us-score")).toBeEmpty();
  await page.locator("#am-file").setInputFiles({
    name: "silence.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(wav(new Float32Array(44100))),
  });
  await expect(page.locator("#am-status")).toContainText("Couldn’t process");
  await expect(page.locator("#am-results")).toBeHidden();
});
