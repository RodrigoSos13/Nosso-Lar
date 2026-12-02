import { defineConfig, devices } from "@playwright/test";
import { generateKeyPairSync } from "node:crypto";
import { SignJWT } from "jose";

const baseURL = "http://localhost:3100";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.E2E_ACCESS_TOKEN ??= await new SignJWT({ email: "browser@example.test" })
  .setProtectedHeader({ alg: "RS256" })
  .setSubject("fixture")
  .setIssuer("https://local.example.test")
  .setAudience("nosso-lar-local-test")
  .setIssuedAt()
  .setExpirationTime("20m")
  .sign(privateKey);

export default defineConfig({
  testDir: "./tests/e2e",
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node scripts/test-worker.mjs",
      url: baseURL + "/api/health",
      timeout: 60_000,
      env: { LOCAL_ACCESS_JWK: JSON.stringify(publicKey.export({ format: "jwk" })) },
    },
    {
      command: "node scripts/test-worker.mjs",
      url: "http://localhost:3102/api/health",
      timeout: 60_000,
      env: { TEST_WORKER_MODE: "public", TEST_WORKER_PORT: "3102" },
    },
  ],
});
