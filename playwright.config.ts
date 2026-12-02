import { defineConfig, devices } from "@playwright/test";
const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run start",
    url: baseURL + "/api/health",
    timeout: 60_000,
    env: { BETTER_AUTH_URL: baseURL, HOSTNAME: "localhost", PORT: "3100" },
  },
});
