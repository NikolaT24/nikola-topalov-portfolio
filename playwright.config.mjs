import { defineConfig } from "@playwright/test";
const inProcess = process.env.TEST_IN_PROCESS === "1";
const baseURL = inProcess
  ? "https://portfolio.test"
  : process.env.TEST_BASE_URL || "http://127.0.0.1:4173";
export default defineConfig({
  testDir: "e2e",
  timeout: 20000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: "retain-on-failure",
    reducedMotion: "reduce",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 950 } } },
    {
      name: "tablet",
      use: { viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    {
      name: "mobile",
      use: { viewport: { width: 390, height: 844 }, hasTouch: true },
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
