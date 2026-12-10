import { defineConfig } from '@playwright/test';

// Separate from the static Pages suite; every API response is intercepted in tests.
export default defineConfig({
  testDir: './e2e-local',
  workers: 1,
  retries: 0,
  timeout: 90000,
  globalTimeout: 240000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5175/',
    browserName: 'chromium',
    channel: process.env.PULSE_PLAYWRIGHT_CHANNEL || undefined,
    headless: true,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 1000 },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175/',
    reuseExistingServer: false,
  },
});
