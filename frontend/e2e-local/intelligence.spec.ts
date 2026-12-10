import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import type { ArenaSession, Autopsy, Comparison, Optimization, OptimizerInput, Regressions, Summary } from '../src/types/analysis';
import type { Experiment, Run, Suite } from '../src/types/api';

// Test-only records, never imported by application code or the public build.
const experimentId = '00000000-0000-4000-8000-000000000001';
const authoredPrompt = 'پرسشِ تست: متن را بدون تغییر نگه دار.';
const authoredOutput = 'پاسخِ تست <script>neverExecute()</script> ' + 'long-output-'.repeat(24);
const caseRecord = { id: 1, name: 'Authored case', category: 'general', language: 'fa-IR', prompt: authoredPrompt, expected_answer: null, evaluation_method: 'none', evaluation_criteria: null };
const suite: Suite = { id: 1, name: 'Test-only suite', description: '', is_public: false, created_at: '2026-01-01T00:00:00Z', cases: [caseRecord] };
const makeRun = (id: number, modelId: number, model: string): Run => ({ id, experiment_id: experimentId, case_id: 1, case_name: caseRecord.name, category: 'general', model_id: modelId, model_name: model, model_identifier: `${model}-id`, repetition: 1, prompt_variant: 'original', response: authoredOutput, status: 'success', error: null, latency_ms: 120, ttft_ms: null, input_tokens: null, output_tokens: null, estimated_cost: null, score: null, score_method: 'unscored', failure_categories: [], created_at: suite.created_at });
const runs = [makeRun(11, 1, 'Fixture Alpha'), makeRun(12, 2, 'Fixture Beta')];
const experiment: Experiment = { id: experimentId, suite_id: suite.id, status: 'completed', repetitions: 1, model_ids: [1, 2], execution_parameters: { suite_name: suite.name, case_count: 1, cases: [caseRecord], prompt_variations: {}, stream: false }, created_at: suite.created_at, started_at: null, completed_at: suite.created_at, error: null, runs };
const summary: Summary = { observed_runs: 3, successful_runs: 3, scored_samples: 3, success_rate: 1, mean_score: 100, mean_latency_ms: 120, mean_ttft_ms: null, total_estimated_cost: null, cost_coverage: 0 };
const comparison: Comparison = { experiment_id: experimentId, model_summaries: [], methodology: 'Test-only fixture', comparisons: [{ case_id: 1, case_name: caseRecord.name, prompt: authoredPrompt, repetition: 1, variant: 'original', run_a_id: 11, run_b_id: 12, model_a_id: 1, model_b_id: 2, model_a: 'Fixture Alpha', model_b: 'Fixture Beta', response_a: authoredOutput, response_b: authoredOutput, score_a: null, score_b: null, status_a: 'success', status_b: 'success', error_a: null, error_b: null, diff: { lexical_similarity: 1, only_in_a: [], only_in_b: [], identical: true, canonical_json_equal: null, line_count_a: 1, line_count_b: 1, methodology: 'Test-only fixture' } }] };
const blind: ArenaSession = { id: 'fixture-review', choice: null, confidence: null, voted: false, case: { category: 'general', prompt: authoredPrompt, expected_answer: null }, A: { response: authoredOutput }, B: { response: authoredOutput }, methodology: 'Test-only fixture' };
const revealed: ArenaSession = { ...blind, choice: 'skip', confidence: 3, voted: true, reveal: { A: { model_name: 'Fixture Alpha', model_identifier: 'fixture-alpha' }, B: { model_name: 'Fixture Beta', model_identifier: 'fixture-beta' } } };
const autopsy: Autopsy = { run_id: 11, experiment_id: experimentId, model_identifier: 'fixture-alpha', test_case: { id: 1, name: caseRecord.name, category: 'general', prompt: authoredPrompt, expected_behavior: null }, response: null, status: 'error', error: 'Provider returned HTTP 400', failure_categories: ['provider_error'], supporting_evidence: [{ category: 'provider_error', evidence: 'Recorded fixture transport failure', confidence: 'observed_transport_failure' }], possible_explanations: [], recommended_follow_up: 'Test-only recommendation; do not execute.', methodology: 'Test-only fixture' };
const candidate = { ...summary, model_id: 1, model_name: 'Fixture Alpha', mean_cost_per_run: null, priority_score: 1 };
const ranking: Optimization = { experiment_id: experimentId, category: 'general', recommendations: [candidate], excluded: [], notice: 'Test-only fixture, not a real measurement.' };
const record: Regressions['comparisons'][number] = { model_id: 1, model_name: 'Fixture Alpha', baseline_id: 'baseline-test', experiment_id: experimentId, baseline_samples: 3, current_samples: 3, date: suite.created_at, previous: summary, current: { ...summary, mean_score: 80 }, conditions_hash: 'fixture-only', changes: [{ metric: 'quality', previous: 100, current: 80, threshold: '10 absolute points' }] };
const history: Regressions = { alerts: [record], comparisons: [record], methodology: 'Test-only fixture' };
const fa: Record<string, string> = JSON.parse(readFileSync('src/locales/fa.json', 'utf8'));
const translated = (key: string, language = 'en') => language === 'fa' ? fa[key] || key : key;

async function mockWorkspace(page: Page, mode: 'populated' | 'empty' | 'error' = 'populated') {
  const calls: { path: string; method: string; body: unknown }[] = [];
  const unexpected: string[] = [], errors: string[] = [];
  let voted = false;
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    if (url.origin !== 'http://127.0.0.1:5175') { unexpected.push('external request'); return route.abort(); }
    if (!path.startsWith('/api/')) return route.continue();
    const body: unknown = request.postData() ? request.postDataJSON() : null;
    calls.push({ path: path + url.search, method: request.method(), body });
    const reply = (json: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json) });
    if (path === '/api/v1/overview') return reply({ providers_count: 0, models_count: mode === 'empty' ? 0 : 2, experiments_count: mode === 'empty' ? 0 : 1, runs_count: mode === 'empty' ? 0 : 2, mean_latency_ms: null, total_estimated_cost: null, recent_experiments: [], recent_alerts: [], notice: 'Test-only fixture' });
    if (path === '/api/v1/experiments' && request.method() === 'GET') return reply(mode === 'empty' ? [] : [{ ...experiment, runs: [] }]);
    if (path === `/api/v1/experiments/${experimentId}`) return reply(experiment);
    if (path === '/api/v1/benchmarks') return reply(mode === 'empty' ? [] : [suite]);
    if (path === '/api/v1/comparisons') return reply(mode === 'error' ? { detail: 'Choose distinct models included in this experiment' } : comparison, mode === 'error' ? 422 : 200);
    if (path === '/api/v1/arena/experiments') return reply(mode === 'empty' ? [] : [{ id: experimentId, status: 'completed', created_at: suite.created_at, suite_name: suite.name, case_count: 1 }]);
    if (path === `/api/v1/arena/experiments/${experimentId}/sessions`) return reply(voted ? [{ id: blind.id, voted: true, choice: 'skip', created_at: suite.created_at }] : []);
    if (path === `/api/v1/arena/experiments/${experimentId}/statistics`) return reply({ total_sessions: voted ? 1 : 0, votes: { a: 0, b: 0, tie: 0, skip: voted ? 1 : 0 }, confidence_mean: voted ? 3 : null, limitations: 'Test-only fixture' });
    if (path === '/api/v1/arena/sessions/start') return reply(mode === 'error' ? { detail: 'No matched successful response pair is available in this experiment' } : blind, mode === 'error' ? 422 : 200);
    if (path === `/api/v1/arena/sessions/${blind.id}`) return reply(voted ? revealed : blind);
    if (path === `/api/v1/arena/sessions/${blind.id}/vote`) { voted = true; return reply(revealed); }
    if (path === '/api/v1/runs/11/autopsy') return reply(autopsy);
    if (path === `/api/v1/experiments/${experimentId}/adaptive-suggestions`) return reply({ suggestions: [], methodology: 'Test-only fixture' });
    if (path === '/api/v1/optimizer') {
      const input = body as OptimizerInput;
      return reply(input.priorities.cost > 0 ? { ...ranking, recommendations: [], excluded: [{ ...candidate, priority_score: null, reason: 'Cost priority requires known pricing and token usage' }] } : ranking);
    }
    if (path === '/api/v1/regressions') return reply(mode === 'empty' ? { alerts: [], comparisons: [], methodology: 'Test-only fixture' } : history);
    unexpected.push(`${request.method()} ${path}`);
    return reply({ detail: 'Unexpected test endpoint: transport blocked' }, 500);
  });
  return { calls, unexpected, errors };
}
async function nav(page: Page, name: string, language = 'en') {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('.sidebar').getByRole('button', { name: translated(name, language), exact: true }).click();
  await expect(page.getByRole('heading', { name: translated(name, language), exact: true, level: 1 })).toBeFocused();
}
async function choose(page: Page, surface: string, language = 'en') {
  const box = page.locator(`[data-connected-surface="${surface}"]`);
  const select = box.getByLabel(translated('Stored experiment', language));
  await expect(select.locator(`option[value="${experimentId}"]`)).toHaveCount(1);
  await select.selectOption(experimentId);
  return box;
}
async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
}
async function reflow(page: Page) {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px`).toBe(true);
  }
}
async function isolated(page: Page, state: Awaited<ReturnType<typeof mockWorkspace>>) {
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
}

test('Connected tools use explicit saved-evidence actions, one blind vote and honest missing cost', async ({ page }) => {
  const state = await mockWorkspace(page);
  await page.goto('./');
  await nav(page, 'Response Diff');
  let box = await choose(page, 'diff');
  await box.getByLabel('Model A').selectOption('1');
  await box.getByLabel('Model B').selectOption('2');
  expect(state.calls.filter(c => c.path === '/api/v1/comparisons')).toHaveLength(0);
  await box.getByRole('button', { name: 'Compare stored responses' }).focus();
  await page.keyboard.press('Enter');
  await expect(box.getByRole('heading', { name: 'Measured text differences' })).toBeVisible();
  await expect(box.getByRole('region', { name: 'Response A' }).locator('pre')).toHaveText(authoredOutput);
  await expect(box.locator('script')).toHaveCount(0);
  await accessible(page);
  await nav(page, 'Blind Arena');
  box = await choose(page, 'arena');
  expect(state.calls.filter(c => c.path === '/api/v1/arena/sessions/start')).toHaveLength(0);
  await box.getByRole('button', { name: 'Start blind review' }).click();
  await expect(box.getByText('Identity withheld', { exact: true })).toHaveCount(2);
  await expect(box.getByText('Fixture Alpha', { exact: true })).toHaveCount(0);
  await expect(box.getByText('Fixture Beta', { exact: true })).toHaveCount(0);
  expect(state.calls.filter(c => c.path === `/api/v1/experiments/${experimentId}`)).toHaveLength(1); // Diff only, never Arena.
  await box.getByRole('button', { name: 'Skip without preference' }).click();
  await expect(box.getByRole('heading', { name: 'Vote recorded' })).toBeVisible();
  await expect(box.getByRole('region', { name: 'Response A' })).toContainText('Fixture Alpha');
  await expect(box.getByRole('button', { name: 'Skip without preference' })).toHaveCount(0);
  expect(state.calls.filter(c => c.path.endsWith('/vote'))).toEqual([{ path: `/api/v1/arena/sessions/${blind.id}/vote`, method: 'POST', body: { choice: 'skip', confidence: 3 } }]);
  await accessible(page);
  await nav(page, 'AI Autopsy');
  box = await choose(page, 'autopsy');
  await box.getByLabel('Stored run').selectOption('11');
  await expect(box.getByRole('heading', { name: 'Observed failure evidence' })).toBeVisible();
  await expect(box.getByText('Provider returned HTTP 400')).toBeVisible();
  await nav(page, 'Cost Optimizer');
  box = await choose(page, 'optimizer');
  await box.getByLabel('Measured category').selectOption('general');
  await box.getByRole('button', { name: 'Rank stored candidates' }).click();
  await expect(box.getByRole('heading', { name: 'Eligible candidates' })).toBeVisible();
  await expect(box.getByText('Estimated cost (USD): — · Mean cost per run')).toBeVisible();
  await box.getByLabel('Cost weight').fill('1');
  await expect(box.getByRole('heading', { name: 'Eligible candidates' })).toHaveCount(0);
  await box.getByRole('button', { name: 'Rank stored candidates' }).click();
  await expect(box.getByText('No eligible candidates under these conditions.')).toBeVisible();
  await nav(page, 'Regression Monitor');
  expect(state.calls.filter(c => c.path.startsWith('/api/v1/regressions'))).toHaveLength(0);
  await page.getByRole('button', { name: 'Check persisted history' }).click();
  await expect(page.getByText('quality: 100 → 80 · 10 absolute points')).toBeVisible();
  await nav(page, 'Persian Benchmark');
  box = await choose(page, 'persian');
  await box.locator('details summary').first().click();
  await expect(box.locator('pre').first()).toHaveText(authoredOutput);
  await nav(page, 'Community');
  await expect(page.getByRole('button', { name: 'Publish report' })).toBeDisabled();
  const posts = state.calls.filter(c => c.method === 'POST');
  expect(posts.map(c => c.path)).toEqual(['/api/v1/comparisons', '/api/v1/arena/sessions/start', `/api/v1/arena/sessions/${blind.id}/vote`, '/api/v1/optimizer?experiment_id=' + experimentId, '/api/v1/optimizer?experiment_id=' + experimentId]);
  await isolated(page, state);
});

test('Populated Local layouts preserve authored text in both languages/themes and on mobile', async ({ page }) => {
  const state = await mockWorkspace(page);
  await page.goto('./');
  for (const language of ['en', 'fa']) {
    if (language === 'fa') await page.getByRole('button', { name: 'تغییر زبان به فارسی', exact: true }).click();
    const t = (key: string) => translated(key, language);
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'fa' ? 'rtl' : 'ltr');
    for (const theme of ['dark', 'light']) {
      if (await page.locator('html').getAttribute('data-theme') !== theme) await page.getByRole('button', { name: t(theme === 'light' ? 'Switch to light theme' : 'Switch to dark theme') }).click();
      for (const name of ['Intelligence surfaces', 'Response Diff', 'Blind Arena', 'AI Autopsy', 'Cost Optimizer', 'Regression Monitor', 'Persian Benchmark', 'Community']) {
        await nav(page, name, language);
        if (name === 'Response Diff') {
          const box = await choose(page, 'diff', language);
          await box.getByLabel(t('Model A')).selectOption('1');
          await box.getByLabel(t('Model B')).selectOption('2');
          await box.getByRole('button', { name: t('Compare stored responses') }).click();
          await expect(box.getByRole('region', { name: t('Response A') }).locator('pre')).toHaveText(authoredOutput);
        } else if (name === 'Blind Arena') {
          const box = await choose(page, 'arena', language);
          await box.getByRole('button', { name: t('Start blind review') }).click();
          await expect(box.getByText(t('Identity withheld'), { exact: true })).toHaveCount(2);
        } else if (name === 'AI Autopsy') {
          const box = await choose(page, 'autopsy', language);
          await box.getByLabel(t('Stored run')).selectOption('11');
          await expect(box.getByRole('heading', { name: t('Observed failure evidence') })).toBeVisible();
        } else if (name === 'Cost Optimizer') {
          const box = await choose(page, 'optimizer', language);
          await box.getByLabel(t('Measured category')).selectOption('general');
          await box.getByRole('button', { name: t('Rank stored candidates') }).click();
          await expect(box.getByRole('heading', { name: t('Eligible candidates') })).toBeVisible();
        } else if (name === 'Regression Monitor') {
          await page.getByRole('button', { name: t('Check persisted history') }).click();
          await expect(page.getByRole('heading', { name: t('Comparable history windows') })).toBeVisible();
        } else if (name === 'Persian Benchmark') {
          const box = await choose(page, 'persian', language);
          await box.locator('details summary').first().click();
          await expect(box.locator('pre').first()).toHaveText(authoredOutput);
        }
        await accessible(page);
        await reflow(page);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole('button', { name: translated('Open navigation', 'fa') }).click();
  await expect(page.locator('.sidebar').getByRole('button', { name: translated('PULSE home', 'fa') })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.sidebar').getByRole('link', { name: translated('Source code', 'fa') })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: translated('Open navigation', 'fa') })).toBeFocused();
  await isolated(page, state);
});

test('Empty Local evidence stays empty, and failed actions expose errors without automatic retry', async ({ page }) => {
  const state = await mockWorkspace(page, 'empty');
  await page.goto('./');
  await nav(page, 'Response Diff');
  await expect(page.getByText('No finished experiments. Run a small benchmark first.')).toBeVisible();
  await nav(page, 'Blind Arena');
  await expect(page.getByText('No finished multi-model experiment is available.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start blind review' })).toBeDisabled();
  await nav(page, 'Persian Benchmark');
  await expect(page.getByText(/^No suite declares Persian case metadata/)).toBeVisible();
  await nav(page, 'Regression Monitor');
  await page.getByRole('button', { name: 'Check persisted history' }).click();
  await expect(page.getByText(/^No compatible history windows meet/)).toBeVisible();
  await accessible(page);
  await isolated(page, state);
  await page.unroute('**/*');
  const failed = await mockWorkspace(page, 'error');
  await page.reload();
  await nav(page, 'Blind Arena');
  const box = await choose(page, 'arena');
  await box.getByRole('button', { name: 'Start blind review' }).click();
  await expect(box.getByRole('alert')).toContainText('No matched successful response pair');
  await accessible(page);
  await reflow(page);
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await expect(box.getByRole('alert')).toContainText(translated('Could not load this surface', 'fa'));
  await expect(box.getByRole('button', { name: translated('Prefer A', 'fa'), exact: true })).toHaveCount(0);
  expect(failed.calls.filter(c => c.path === '/api/v1/arena/sessions/start')).toHaveLength(1);
  await isolated(page, failed);
});
