import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const FAKE_GEMINI_PORT = 3101;
const FAKE_GEMINI = `http://localhost:${FAKE_GEMINI_PORT}`; // cùng địa chỉ với tests/e2e/helpers.ts

// Test chức năng chạy trên CI với Supabase local (xem .github/workflows/ci.yml).
// tests/e2e/global-setup.ts từ chối chạy nếu database không phải localhost.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1, // các test dùng chung 1 database
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "vi-VN",
    timezoneId: "Asia/Tokyo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], storageState: "tests/e2e/.auth/state.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    {
      // Gemini giả (tests/e2e/fake-gemini.mjs): test không gọi Google
      command: `node tests/e2e/fake-gemini.mjs`,
      url: `http://localhost:${FAKE_GEMINI_PORT}/__health`,
      env: { FAKE_GEMINI_PORT: String(FAKE_GEMINI_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      env: {
        ...(process.env as Record<string, string>),
        GEMINI_API_KEY: "fake-key",
        GEMINI_BASE_URL: FAKE_GEMINI,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
