import { expect, test } from '@playwright/test';

test('Pages assets, navigation, reload, and no-backend boundary', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const requests: string[] = [];
  const failedResponses: string[] = [];
  const failedRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  page.on('response', response => { if (response.status() >= 400) failedResponses.push(response.url()); });
  page.on('requestfailed', request => failedRequests.push(request.url()));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await expect(page.getByRole('note', { name: 'Demo limitations' })).toContainText('Backend is not deployed');
  await expect(page.getByRole('button', { name: 'Workspace access', exact: true })).toHaveCount(0);
  const destinations = ['Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history',
    'Intelligence surfaces', 'Persian Benchmark', 'Response Diff', 'Blind Arena', 'AI Autopsy',
    'Cost Optimizer', 'Regression Monitor', 'Community', 'Settings'];
  for (const name of destinations) {
    await page.locator('.sidebar').getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.locator('input, textarea, form')).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Providers', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Add provider', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Benchmark Lab', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run experiment', exact: true })).toBeDisabled();
  // Views use in-memory navigation, not history paths that would 404 on Pages.
  await page.reload();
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
  expect(failedResponses).toEqual([]);
  expect(failedRequests).toEqual([]);
  expect(errors).toEqual([]);
});
