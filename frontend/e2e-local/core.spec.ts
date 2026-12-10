import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import type { DNA, Experiment, Model, Provider, Suite } from '../src/types/api';

// Disposable browser-only fixtures. No real backend, credential or provider is used.
const provider: Provider = { id: 1, name: 'Core fixture gateway', kind: 'openai_compatible', base_url: 'https://gateway.example/v1' };
const model: Model = { id: 1, provider_id: 1, provider_name: provider.name, provider_kind: provider.kind, name: 'Core fixture model', model_identifier: 'core-fixture-model', capabilities: {}, input_price_per_million: null, output_price_per_million: null, enabled: true };
const suite: Suite = { id: 1, name: 'Core fixture suite', description: 'Authored fixture description', is_public: false, created_at: '2026-01-01T00:00:00Z', cases: [{ id: 1, name: 'Core fixture case', category: 'general', language: 'fa', prompt: 'پرسش بدون تغییر', expected_answer: null, evaluation_method: 'none', evaluation_criteria: null }] };
const experiment: Experiment = { id: '00000000-0000-4000-8000-000000000099', suite_id: 1, status: 'completed_with_errors', repetitions: 1, model_ids: [1], execution_parameters: { case_count: 1, stream: true }, created_at: suite.created_at, started_at: suite.created_at, completed_at: suite.created_at, error: null, runs: [{ id: 1, experiment_id: '00000000-0000-4000-8000-000000000099', case_id: 1, case_name: suite.cases[0].name, category: 'general', model_id: 1, model_name: model.name, model_identifier: model.model_identifier, repetition: 1, prompt_variant: 'original', status: 'error', response: null, error: 'Provider request timed out', latency_ms: null, ttft_ms: null, input_tokens: null, output_tokens: null, estimated_cost: null, score: null, score_method: 'none', failure_categories: ['provider_error'], created_at: suite.created_at }] };
const dna: DNA = { model_id: 1, model_name: model.name, model_identifier: model.model_identifier, provider: provider.name, observed_runs: 1, successful_runs: 0, success_rate: 0, mean_score: null, mean_latency_ms: null, mean_output_tokens_per_second: null, total_estimated_cost: null, measured_categories: {}, limitations: ['No synthetic scores are shown.'] };
const fa: Record<string, string> = JSON.parse(readFileSync('src/locales/fa.json', 'utf8'));
const tr = (message: string, language = 'en') => language === 'fa' ? fa[message] || message : message;

async function workspace(page: Page, populated = false, requireAccess = false) {
  let configured = populated, registered = populated, authored = populated, launched = populated;
  const calls: { method: string; path: string; body: unknown; authorization: string | undefined }[] = [];
  const unexpected: string[] = [], errors: string[] = [];
  const fail = new Set<string>();
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    if (url.origin !== 'http://127.0.0.1:5175') { unexpected.push('external'); return route.abort(); }
    if (!path.startsWith('/api/')) return route.continue();
    const method = request.method(), key = `${method} ${path}`;
    calls.push({ method, path, body: request.postData() ? request.postDataJSON() : null, authorization: request.headers()['x-pulse-admin-token'] });
    const reply = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (requireAccess && request.headers()['x-pulse-admin-token'] !== 'browser-fixture-only') return reply({ detail: 'Private fixture auth diagnostic must not be displayed' }, 401);
    if (fail.has(key)) return reply({ detail: 'Controlled fixture failure' }, 503);
    if (path === '/api/v1/overview') return reply({ providers_count: +configured, models_count: +registered, experiments_count: +launched, runs_count: +launched, mean_latency_ms: null, total_estimated_cost: null, recent_experiments: launched ? [experiment] : [], recent_alerts: [], notice: 'Only observed metrics are available.' });
    if (path === '/api/v1/providers') {
      if (method === 'POST') { configured = true; return reply(provider, 201); }
      return reply(configured ? [provider] : []);
    }
    if (path === '/api/v1/providers/1/test') return reply({ ok: true, models: [model.model_identifier], message: 'Model listing succeeded; generation capabilities are not yet verified' });
    if (path === '/api/v1/models') {
      if (method === 'POST') { registered = true; return reply(model, 201); }
      return reply(registered ? [model] : []);
    }
    if (path === '/api/v1/models/1/dna') return reply(populated ? { ...dna, successful_runs: 1, success_rate: 1, mean_score: 100, mean_latency_ms: 120, measured_categories: { persian_comprehension: 100 } } : dna);
    if (path === '/api/v1/benchmarks') {
      if (method === 'POST') { authored = true; return reply(suite, 201); }
      return reply(authored ? [suite] : []);
    }
    if (path === '/api/v1/experiments') {
      if (method === 'POST') { launched = true; return reply(experiment, 202); }
      return reply(launched ? [{ ...experiment, runs: [] }] : []);
    }
    if (path === `/api/v1/experiments/${experiment.id}`) return reply(experiment);
    unexpected.push(key);
    return reply({ detail: 'Unexpected fixture endpoint; blocked' }, 500);
  });
  return { calls, unexpected, errors, fail };
}
async function nav(page: Page, name: string, language = 'en') {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const destination = page.locator('.sidebar').getByRole('button', { name: tr(name, language), exact: true });
  const changed = await destination.getAttribute('aria-current') !== 'page';
  await destination.click();
  const heading = page.getByRole('heading', { name: tr(name, language), exact: true, level: 1 });
  await expect(heading).toBeVisible();
  if (changed) await expect(heading).toBeFocused();
}
async function audit(page: Page, reflow = true) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
  if (reflow) for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    // Windows font metrics hid a narrow English heading overflow that Linux
    // Chromium caught. Require actual wrapping, not clipped content or tolerance.
    if (width <= 580 && await page.locator('.page-heading').count()) {
      await expect(page.locator('.page-heading')).toHaveCSS('flex-wrap', 'wrap');
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { message: `${width}px` }).toBe(true).catch(async error => {
      console.log(await page.evaluate(() => Array.from(document.querySelectorAll('main *, .topbar *')).map(element => { const r = element.getBoundingClientRect(); return { tag: element.tagName, class: element.getAttribute('class'), left: r.left, right: r.right, width: r.width, scroll: element.scrollWidth }; }).filter(box => box.width && (box.right > innerWidth + 1 || box.left < -1)).slice(0, 20)));
      throw error;
    });
    const dialog = page.getByRole('dialog');
    if (await dialog.count()) expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth), `dialog at ${width}px`).toBe(true);
  }
}
async function isolated(page: Page, state: Awaited<ReturnType<typeof workspace>>) {
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
}

test('Missing or rejected tab access is an actionable bilingual unlock step, including after reload', async ({ page }) => {
  const state = await workspace(page, true, true);
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Unlock your local workspace', level: 1 })).toBeVisible();
  await expect(page.getByText('Could not load this surface', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Private fixture auth diagnostic must not be displayed', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await audit(page);
  await page.getByRole('button', { name: tr('Enter workspace token', 'fa'), exact: true }).click();
  await expect(page.getByLabel(tr('Workspace token', 'fa'), { exact: true })).toBeFocused();
  await page.getByLabel(tr('Workspace token', 'fa'), { exact: true }).fill('incorrect-fixture-token');
  await page.getByRole('button', { name: tr('Apply access', 'fa'), exact: true }).click();
  await expect(page.getByText(tr('The server did not accept that workspace token. Check PULSE_ADMIN_TOKEN on this server and try again.', 'fa'))).toBeVisible();
  await page.getByRole('button', { name: tr('Enter workspace token', 'fa'), exact: true }).click();
  await page.getByLabel(tr('Workspace token', 'fa'), { exact: true }).fill('browser-fixture-only');
  await page.getByRole('button', { name: tr('Apply access', 'fa'), exact: true }).click();
  await expect(page.locator('.stats-grid')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Unlock your local workspace', level: 1 })).toBeVisible();
  expect(state.calls.every(call => call.method === 'GET')).toBe(true);
  await isolated(page, state);
});

test('Core workflow: memory-only access, provider/model/suite save, explicit streaming launch, history and DNA', async ({ page }) => {
  const state = await workspace(page);
  await page.goto('./');
  await expect(page.getByText('No experiments yet')).toBeVisible();
  await expect(page.locator('.demo-notice')).toHaveCount(0);
  await page.getByRole('button', { name: 'Workspace access', exact: true }).click();
  await page.getByLabel('Workspace token', { exact: true }).fill('browser-fixture-only');
  await audit(page);
  await page.getByRole('button', { name: 'Apply access', exact: true }).click();
  await nav(page, 'Providers');
  await page.getByRole('button', { name: 'Add your first provider', exact: true }).click();
  await page.getByLabel('Display name', { exact: true }).fill(provider.name);
  await page.getByLabel('Base URL', { exact: false }).fill(provider.base_url);
  await page.getByLabel('API key', { exact: true }).fill('non-secret-browser-fixture');
  await audit(page);
  await page.getByRole('button', { name: 'Save provider', exact: true }).click();
  await expect(page.getByRole('heading', { name: provider.name })).toBeVisible();
  const save = state.calls.filter(c => c.path === '/api/v1/providers' && c.method === 'POST');
  expect(save).toHaveLength(1);
  expect(save[0].body).toEqual({ name: provider.name, kind: provider.kind, base_url: provider.base_url, api_key: 'non-secret-browser-fixture' });
  expect(save[0].authorization).toBe('browser-fixture-only');
  expect(state.calls.filter(c => c.path.endsWith('/test'))).toHaveLength(0);
  await page.getByRole('button', { name: 'Test connection', exact: true }).click();
  await expect(page.getByText('Model listing succeeded; generation capabilities are not yet verified')).toBeVisible();
  await nav(page, 'Models');
  await page.getByRole('button', { name: 'Register model', exact: true }).first().click();
  await page.getByLabel('Display name', { exact: true }).fill(model.name);
  await page.getByLabel('Exact model identifier', { exact: true }).fill(model.model_identifier);
  await audit(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Register model', exact: true }).click();
  await expect(page.getByText(model.name, { exact: true })).toBeVisible();
  expect(state.calls.find(c => c.path === '/api/v1/models' && c.method === 'POST')?.body).toMatchObject({ input_price_per_million: null, output_price_per_million: null });
  await nav(page, 'Benchmark Lab');
  await page.getByRole('button', { name: 'Create suite', exact: true }).click();
  await page.getByLabel('Suite name', { exact: true }).fill(suite.name);
  await page.getByLabel('Description', { exact: true }).fill(suite.description);
  await page.getByLabel('Case name', { exact: true }).fill(suite.cases[0].name);
  await page.getByLabel('Language', { exact: false }).selectOption('fa');
  await page.getByLabel('Prompt', { exact: true }).fill(suite.cases[0].prompt);
  await audit(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Create suite', exact: true }).click();
  await expect(page.getByRole('heading', { name: suite.name })).toBeVisible();
  expect(state.calls.find(c => c.path === '/api/v1/benchmarks' && c.method === 'POST')?.body).toMatchObject({ cases: [{ prompt: suite.cases[0].prompt, language: 'fa', expected_answer: null }] });
  await page.getByRole('button', { name: 'Run this suite', exact: true }).click();
  await page.getByLabel('Response mode', { exact: false }).selectOption('stream');
  await page.getByLabel('Maximum output tokens (optional)', { exact: false }).fill('16');
  await audit(page);
  await page.getByRole('button', { name: 'Launch experiment', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Experiment history', level: 1 })).toBeVisible();
  expect(state.calls.filter(c => c.method === 'POST' && c.path === '/api/v1/experiments').map(c => c.body)).toEqual([{ suite_id: 1, model_ids: [1], repetitions: 1, stream: true, request_parameters: { max_tokens: 16 } }]);
  await page.getByRole('button', { name: 'Inspect', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Provider request timed out');
  await audit(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Inspect', exact: true })).toBeFocused();
  await nav(page, 'Models');
  await page.getByRole('button', { name: 'Open profile', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('No scored categories');
  await audit(page);
  await page.keyboard.press('Escape');
  await nav(page, 'Settings');
  await page.getByRole('button', { name: 'Clear access', exact: true }).click();
  await nav(page, 'Providers');
  expect(state.calls.filter(c => c.path === '/api/v1/providers').at(-1)?.authorization).toBeUndefined();
  await isolated(page, state);
});

test('Every core populated surface and form remains readable in both languages, themes and mobile sizes', async ({ page }) => {
  const state = await workspace(page, true);
  await page.goto('./');
  for (const language of ['en', 'fa']) {
    if (language === 'fa') await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
    for (const theme of ['dark', 'light']) {
      if (await page.locator('html').getAttribute('data-theme') !== theme) await page.locator('.theme-toggle').click();
      for (const name of ['Overview', 'Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history', 'Settings']) {
        await nav(page, name, language);
        if (name === 'Model DNA') {
          await page.getByLabel(tr('Choose a model', language)).selectOption('1');
          const bar = page.locator('.recharts-bar-rectangle path').first();
          await expect(bar).toBeVisible();
          await expect.poll(() => bar.evaluate(element => getComputedStyle(element).fill)).toBe(theme === 'light' ? 'rgb(67, 103, 37)' : 'rgb(212, 243, 154)');
          await expect.poll(() => page.locator('.recharts-cartesian-axis-tick-value').first().evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(13);
        }
        await audit(page);
        const open = name === 'Providers' ? 'Add provider' : name === 'Models' ? 'Register model' : name === 'Benchmark Lab' ? 'New suite' : name === 'Experiment history' ? 'Inspect' : '';
        if (open) {
          await page.getByRole('button', { name: tr(open, language), exact: true }).click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await audit(page);
          await page.keyboard.press('Escape');
        }
        expect(await page.locator('main').innerText()).not.toMatch(/Backend is not deployed|not connected to analysis APIs/);
      }
    }
  }
  await isolated(page, state);
});

test('Core error surfaces keep failed saves and detail retrieval visible without hiding or auto-repeating mutations', async ({ page }) => {
  const state = await workspace(page, true);
  await page.goto('./');
  for (const [name, open, path] of [
    ['Providers', 'Add provider', '/api/v1/providers'],
    ['Models', 'Register model', '/api/v1/models'],
    ['Benchmark Lab', 'New suite', '/api/v1/benchmarks'],
  ]) {
    state.fail.add(`POST ${path}`);
    await nav(page, name);
    await page.getByRole('button', { name: open, exact: true }).click();
    const dialog = page.getByRole('dialog');
    if (name === 'Providers') {
      await dialog.getByLabel('Display name', { exact: true }).fill('Failure fixture');
      await dialog.getByLabel('Base URL', { exact: false }).fill(provider.base_url);
      await dialog.getByLabel('API key', { exact: true }).fill('non-secret-browser-fixture');
    } else if (name === 'Models') {
      await dialog.getByLabel('Display name', { exact: true }).fill('Failure fixture');
      await dialog.getByLabel('Exact model identifier', { exact: true }).fill('failure-fixture');
    } else {
      await dialog.getByLabel('Suite name', { exact: true }).fill('Failure fixture');
      await dialog.getByLabel('Case name', { exact: true }).fill('Failure case');
      await dialog.getByLabel('Prompt', { exact: true }).fill('Failure prompt');
    }
    await dialog.getByRole('button', { name: name === 'Providers' ? 'Save provider' : name === 'Models' ? 'Register model' : 'Create suite', exact: true }).click();
    await expect(dialog).toContainText('Controlled fixture failure');
    expect(state.calls.filter(c => c.method === 'POST' && c.path === path)).toHaveLength(1);
    await page.keyboard.press('Escape');
  }
  await nav(page, 'Providers');
  state.fail.add('POST /api/v1/providers/1/test');
  await page.getByRole('button', { name: 'Test connection', exact: true }).click();
  await expect(page.getByText('Controlled fixture failure', { exact: true })).toBeVisible();
  state.fail.add(`GET /api/v1/experiments/${experiment.id}`);
  await nav(page, 'Experiment history');
  await page.getByRole('button', { name: 'Inspect', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Could not load this surface', { timeout: 15000 });
  await expect(page.getByRole('dialog')).toContainText('Controlled fixture failure');
  state.fail.delete(`GET /api/v1/experiments/${experiment.id}`);
  await page.getByRole('button', { name: 'Retry loading experiment', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Provider request timed out');
  await page.keyboard.press('Escape');
  state.fail.add('GET /api/v1/models/1/dna');
  await nav(page, 'Model DNA');
  await page.getByLabel('Choose a model').selectOption('1');
  await expect(page.getByText('Could not load this surface')).toBeVisible({ timeout: 15000 });
  await isolated(page, state);
});
