import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "test/viewer",
  testMatch: "**/*.spec.ts",
  globalSetup: "./test/viewer/global-setup.ts",
  fullyParallel: true,
  reporter: "list",
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
  ],
});
