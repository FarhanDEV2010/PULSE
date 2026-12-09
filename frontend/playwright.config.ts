import { defineConfig } from '@playwright/test';

const deployedURL = process.env.PULSE_PAGES_TEST_URL;
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  timeout: 60000,
  globalTimeout: 180000,
  reporter: 'list',
  use: {
    baseURL: deployedURL || 'http://127.0.0.1:4173/PULSE/',
    browserName: 'chromium',
    channel: process.env.PULSE_PLAYWRIGHT_CHANNEL || undefined,
    headless: true,
  },
  webServer: deployedURL ? undefined : {
    command: 'npm run preview:pages -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/PULSE/',
    reuseExistingServer: false,
  },
});
