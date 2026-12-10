import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const surfaces = [
  { name: 'Persian Benchmark', id: 'persian', region: 'Persian evaluation design' },
  { name: 'Response Diff', id: 'diff', region: 'Response comparison workbench' },
  { name: 'Blind Arena', id: 'arena', region: 'Blind review protocol' },
  { name: 'AI Autopsy', id: 'autopsy', region: 'Failure evidence dossier' },
  { name: 'Cost Optimizer', id: 'optimizer', region: 'Cost and quality decision guide' },
  { name: 'Regression Monitor', id: 'regression', region: 'Snapshot compatibility guide' },
  { name: 'Community', id: 'community', region: 'Report publication boundaries' },
];

async function navigate(page: Page, name: string) {
  await page.locator('.sidebar').getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible();
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) }))).toEqual([]);
}

test('Every Intelligence destination has an exclusive workbench instead of a repeated card hub', async ({ page, baseURL }) => {
  const unexpected: string[] = [];
  const errors: string[] = [];
  page.on('request', request => { if (!request.url().startsWith(baseURL!) || request.url().includes('/api/')) unexpected.push(request.url()); });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await navigate(page, 'Intelligence surfaces');
  await expect(page.locator('.intelligence-grid .intelligence-card')).toHaveCount(7);
  const bodyTexts = new Set<string>();
  for (const { name, id, region } of surfaces) {
    await navigate(page, 'Intelligence surfaces');
    await page.getByRole('button', { name: `Explore ${name}`, exact: true }).click();
    await expect(page.locator('[data-intelligence-surface]')).toHaveAttribute('data-intelligence-surface', id);
    await expect(page.getByRole('region', { name: region, exact: true })).toBeVisible();
    await expect(page.locator('.intelligence-grid')).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: `${name} availability` })).toContainText('Static preview · no backend');
    await expect(page.locator('input, textarea, form')).toHaveCount(0);
    bodyTexts.add(await page.locator('[data-intelligence-surface]').innerText());
  }
  expect(bodyTexts.size).toBe(7);
  expect(unexpected).toEqual([]);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('Intelligence controls explain the correct workflow without running or faking analysis', async ({ page, baseURL }) => {
  const unexpected: string[] = [];
  page.on('request', request => { if (!request.url().startsWith(baseURL!) || request.url().includes('/api/')) unexpected.push(request.url()); });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await navigate(page, 'Persian Benchmark');
  await expect(page.locator('.persian-specimen')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('tab', { name: 'Orthography' }).focus();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'References' })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('A reference is a scoring contract');
  await navigate(page, 'Response Diff');
  await expect(page.getByRole('region', { name: 'Response A', exact: true })).toContainText('No response selected');
  await expect(page.getByRole('region', { name: 'Response B', exact: true })).toContainText('No response selected');
  await page.getByRole('tab', { name: 'JSON structure' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Invalid JSON must remain a visible parse failure');
  await expect(page.getByRole('button', { name: 'Compare stored responses' })).toBeDisabled();
  await navigate(page, 'Blind Arena');
  await page.getByRole('button', { name: '03 Reveal' }).click();
  await expect(page.getByRole('heading', { name: 'Reveal only after a recorded vote.' })).toBeVisible();
  await expect(page.getByText('Identity withheld', { exact: true })).toHaveCount(2);
  for (const name of ['Prefer A', 'Tie', 'Prefer B']) await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
  await navigate(page, 'AI Autopsy');
  await page.getByText('A reference mismatch is not a root cause.', { exact: true }).click();
  await expect(page.getByText(/Ambiguity, formatting, or a bad reference/)).toBeVisible();
  await navigate(page, 'Cost Optimizer');
  await page.getByRole('tab', { name: 'Cost first' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Unknown pricing is not zero cost.');
  await expect(page.getByText(/No candidates ranked/)).toContainText('No savings estimated.');
  await navigate(page, 'Regression Monitor');
  await page.getByText('What would a regression flag actually mean?', { exact: true }).click();
  await expect(page.getByText(/This page starts no polling or monitoring task/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check persisted history' })).toBeDisabled();
  await navigate(page, 'Community');
  await page.getByText('Review prompt and response privacy.', { exact: true }).click();
  await expect(page.getByText(/Model inputs and outputs may contain confidential material/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish report' })).toBeDisabled();
  expect(unexpected).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('All seven Intelligence layouts are accessible in both themes and reflow on mobile', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') await page.getByRole('button', { name: 'Switch to light theme' }).click();
    for (const { name } of surfaces) {
      await navigate(page, name);
      await expectAccessible(page);
    }
  }
  for (const { name } of surfaces) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await navigate(page, name);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name} at ${width}px`).toBe(true);
    }
  }
});
