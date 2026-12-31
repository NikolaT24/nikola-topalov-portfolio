import { defineConfig } from "@playwright/test";
const inProcess = process.env.TEST_IN_PROCESS === "1";
const baseURL = inProcess
  ? "https://portfolio.test"
  : process.env.TEST_BASE_URL || "http://127.0.0.1:4173";
const chromium = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? {
      launchOptions: {
        executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      },
    }
  : {};
export default defineConfig({
  testDir: "e2e",
  timeout: 20000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: "retain-on-failure",
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "desktop",
      use: { ...chromium, viewport: { width: 1440, height: 950 } },
    },
    {
      name: "tablet",
      use: {
        ...chromium,
        viewport: { width: 768, height: 1024 },
        hasTouch: true,
      },
    },
    {
      name: "mobile",
      use: {
        ...chromium,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      },
    },
    {
      name: "firefox",
      testMatch: "visitor.spec.mjs",
      use: { browserName: "firefox", viewport: { width: 1366, height: 900 } },
    },
    {
      name: "webkit",
      testMatch: "visitor.spec.mjs",
      use: {
        browserName: "webkit",
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer:
    inProcess || process.env.TEST_BASE_URL
      ? undefined
      : {
          command: "npm start",
          url: baseURL,
          reuseExistingServer: !process.env.CI,
        },
});
