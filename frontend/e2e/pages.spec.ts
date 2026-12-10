import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) }))).toEqual([]);
}

test('Pages assets, navigation, reload, and no-backend boundary', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const requests: string[] = [];
  const failedResponses: string[] = [];
  const failedRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  page.on('response', response => { if (response.status() >= 400) failedResponses.push(response.url()); });
  page.on('requestfailed', request => failedRequests.push(`${request.url()} ${request.failure()?.errorText || 'unknown network failure'}`));
  // A slower public font exposed a reload race: navigation could cancel an
  // in-flight download. Hold the real asset until traversal finishes, then
  // require its successful response and settled fonts before reloading. No
  // abort/network error is ignored and no response body is substituted.
  const latinFont = /\/PULSE\/assets\/vazirmatn-latin-[^/]+\.woff2$/;
  const fontRequested = page.waitForRequest(request => latinFont.test(request.url()));
  const fontResponse = page.waitForResponse(response => latinFont.test(response.url()));
  let releaseFont!: () => void;
  const fontGate = new Promise<void>(resolve => { releaseFont = resolve; });
  await page.route(latinFont, async route => { await fontGate; await route.continue(); });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await expect(page.getByRole('note', { name: 'Demo limitations' })).toContainText('Backend is not deployed');
  await expect(page.getByRole('button', { name: 'Workspace access', exact: true })).toHaveCount(0);
  const destinations = ['Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history',
    'Intelligence surfaces', 'Persian Benchmark', 'Response Diff', 'Blind Arena', 'AI Autopsy',
    'Cost Optimizer', 'Regression Monitor', 'Community', 'Settings'];
  for (const name of destinations) {
    await page.locator('.sidebar').getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible();
    await expect(page.locator('input, textarea, form')).toHaveCount(0);
    await expectNoOverflow(page);
  }
  await fontRequested;
  releaseFont();
  const loadedFont = await fontResponse;
  expect(loadedFont.status()).toBe(200);
  expect(await loadedFont.finished()).toBeNull();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('14px Vazirmatn', 'Aa'))).toBe(true);
  await page.getByRole('button', { name: 'Providers', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Add provider', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Benchmark Lab', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run experiment', exact: true })).toBeDisabled();
  // Views use in-memory navigation, not history paths that would 404 on Pages.
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Meet PULSE. Meet the maker.' })).toBeVisible();
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Models', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Models', exact: true })).toBeVisible();
  await expect(page.locator('.sidebar')).not.toHaveClass(/open/);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  expect(requests.filter(url => url.includes('/api/'))).toEqual([]);
  expect(requests.every(url => url.startsWith(baseURL!))).toBe(true);
  expect(requests.some(url => new URL(url).pathname.startsWith('/PULSE/assets/'))).toBe(true);
  expect(requests.some(url => url.endsWith('.woff2'))).toBe(true);
  expect(failedResponses).toEqual([]);
  expect(failedRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test('Navigation search, dialogs, and measurement dimensions work without sending anything', async ({ page, baseURL }) => {
  const unexpected: string[] = [];
  page.on('request', request => { if (!request.url().startsWith(baseURL!) || request.url().includes('/api/')) unexpected.push(request.url()); });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  const search = page.getByRole('button', { name: 'Search navigation' });
  await search.click();
  const dialog = page.getByRole('dialog', { name: 'Jump to a surface' });
  const input = page.getByRole('combobox', { name: 'Find a page' });
  await expect(input).toBeFocused();
  await input.fill('nothing-matches-this-page');
  await expect(dialog).toContainText('No surfaces found');
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(dialog).toBeVisible();
  await input.fill('Model DNA');
  await input.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Model DNA', exact: true })).toBeVisible();
  const latency = page.getByRole('tab', { name: 'Latency', exact: true });
  await latency.focus();
  await latency.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Reliability', exact: true })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('Did the request succeed?');
  await page.keyboard.press('End');
  await expect(page.getByRole('tabpanel')).toContainText('What was the response measured against?');
  await search.focus();
  await page.keyboard.press('Control+k');
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(search).toBeFocused();
  await page.getByRole('button', { name: 'About this demo' }).click();
  const details = page.getByRole('dialog', { name: 'A window into PULSE' });
  await expect(details).toContainText('Do not enter workspace tokens or provider keys');
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(details).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(details).toHaveCount(0);
  expect(unexpected).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('Dark and light surfaces pass automated accessibility checks', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  for (const name of ['Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history', 'Intelligence surfaces', 'Settings']) {
    await page.locator('.sidebar').getByRole('button', { name, exact: true }).click();
    await expectAccessible(page);
  }
  await page.getByRole('button', { name: 'Search navigation' }).click();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'About this demo' }).click();
  await expectAccessible(page);
});

test('Responsive navigation traps focus, restores it, and recovers after a desktop resize', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await expectNoOverflow(page);
  const open = page.getByRole('button', { name: 'Open navigation' });
  const sidebar = page.getByRole('complementary', { name: 'Workspace navigation', includeHidden: true });
  await open.click();
  await expect(sidebar).toHaveClass(/open/);
  await expect(sidebar.getByRole('button', { name: 'PULSE home' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(sidebar.getByRole('link', { name: 'Source code' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sidebar.getByRole('button', { name: 'PULSE home' })).toBeFocused();
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sidebar).not.toHaveClass(/open/);
  await expect(open).toBeFocused();
  await open.click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(sidebar).not.toHaveClass(/open/);
  await expect(page.locator('.main-shell')).not.toHaveAttribute('inert', '');
  await page.getByRole('button', { name: 'Search navigation' }).click();
  await expect(page.getByRole('combobox', { name: 'Find a page' })).toBeFocused();
  await page.keyboard.press('Escape');
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoOverflow(page);
  }
});

test('Motion can be paused and is disabled by the system reduced-motion preference', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  const orbit = page.locator('.orbit-one');
  await expect(orbit).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Pause animations' }).click();
  await expect(orbit).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Resume animations' }).click();
  await expect(orbit).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(orbit).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.page-scene')).toHaveCSS('animation-name', 'none');
});
