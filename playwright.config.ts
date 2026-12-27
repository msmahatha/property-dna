import { defineConfig, devices } from "@playwright/test";
const port = 3111;
/** Runs the production build in demo mode against a throwaway in-memory database. */
export default defineConfig({
  testDir: "tests/e2e", timeout: 90_000, fullyParallel: false, workers: 1, retries: 0, reporter: "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure", launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {} },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } }, testIgnore: /mobile/ }, { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile/ }],
  webServer: { command: `npx next start -p ${port}`, port, reuseExistingServer: false, env: { APP_MODE: "demo", APP_URL: `http://localhost:${port}`, LOCAL_DB_DIR: "memory://", LOCAL_FILES_DIR: ".data/e2e-files", E2E_SHOW_STAFF_CODES: "1" } },
});
