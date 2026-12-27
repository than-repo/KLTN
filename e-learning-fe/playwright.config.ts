import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:31268", browserName: "chromium" },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 31268",
    url: "http://127.0.0.1:31268",
    reuseExistingServer: false,
  },
});
