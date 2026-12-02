import { defineConfig } from "@playwright/test";
const baseURL = process.env.SILEVRA_BASE_URL ?? "http://localhost:5173";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: {
    baseURL,
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: process.env.SILEVRA_BASE_URL
    ? undefined
    : {
        command: "npm run dev -- --strictPort",
        url: "http://localhost:5173",
        reuseExistingServer: true,
        timeout: 60000,
      },
  reporter: "list",
});
