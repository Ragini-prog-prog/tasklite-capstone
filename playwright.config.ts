import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    headless: true,
    baseURL: process.env.APP_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  // Only run TS/JS specs by default. The repo already contains a Python Playwright test file.
  // Keeping both allows teams to choose their preferred runner.
  testMatch: ['**/*.spec.ts'],
});
