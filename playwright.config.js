import { defineConfig, devices } from '@playwright/test';

const live = process.env.BASE_URL;
const base = live || 'http://localhost:4173/JobMatch/';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: base, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: live
    ? undefined
    : {
        command: 'npm run build && npm run preview -- --strictPort',
        url: 'http://localhost:4173/JobMatch/',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
