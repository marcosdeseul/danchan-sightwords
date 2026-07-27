import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./test/storybook",
  timeout: 30_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:6006",
    channel: process.env.PLAYWRIGHT_CHANNEL,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run storybook -- --ci",
    url: "http://127.0.0.1:6006",
    reuseExistingServer: !process.env.CI,
  },
});
