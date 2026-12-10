import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';

// Run after `npm run build:pages && npm run check:pages`, from frontend/.
// Captures only the real static interface. No API fixtures, workspace data,
// browser storage, remote images or provider requests are permitted.
const origin = 'http://127.0.0.1:4176';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--mode', 'pages', '--host', '127.0.0.1', '--port', '4176', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.on('data', data => { if (data.toString().includes('4176')) resolve(); });
    server.stderr.on('data', data => process.stderr.write(data));
    server.on('error', reject);
    server.on('exit', code => reject(new Error(`Static preview exited: ${code}`)));
  });
  mkdirSync('../docs/assets', { recursive: true });
  browser = await chromium.launch({ channel: process.env.PULSE_PLAYWRIGHT_CHANNEL || undefined });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 2, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  const forbidden = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.includes('/api/')) { forbidden.push(url.origin + url.pathname); return route.abort(); }
    return route.continue();
  });
  await page.goto(`${origin}/PULSE/`);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').screenshot({ path: '../docs/assets/welcome.png' });
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await expect(page.getByRole('note', { name: 'Demo limitations' })).toBeVisible();
  await page.screenshot({ path: '../docs/assets/overview-dark.png' });
  await page.locator('.sidebar').getByRole('button', { name: 'Response Diff', exact: true }).click();
  await page.screenshot({ path: '../docs/assets/response-diff-guide.png' });
  await page.locator('.sidebar').getByRole('button', { name: 'Model DNA', exact: true }).click();
  await page.locator('.theme-toggle').click();
  await page.screenshot({ path: '../docs/assets/dna-light.png' });
  await page.locator('.sidebar').getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.screenshot({ path: '../docs/assets/overview-fa-light.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '../docs/assets/mobile-fa.png' });
  expect(forbidden).toEqual([]);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  console.log('Captured six real static-preview screenshots at 2× resolution; no backend/external requests, errors or browser storage.');
} finally {
  if (browser) await browser.close();
  server.kill();
}
