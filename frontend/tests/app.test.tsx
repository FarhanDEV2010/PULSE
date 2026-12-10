import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { api } from '../src/services/api';
import type { Model, Provider, Suite } from '../src/types/api';

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
  return userEvent.setup();
}

function emptyWorkspace() {
  vi.spyOn(api, 'overview').mockResolvedValue({
    providers_count: 0, models_count: 0, experiments_count: 0, runs_count: 0,
    mean_latency_ms: null, total_estimated_cost: null, recent_experiments: [], recent_alerts: [],
    notice: 'Only observed metrics are available.',
  });
  vi.spyOn(api, 'experiments').mockResolvedValue([]);
}

describe('Workspace surfaces', () => {
  it('shows an honest empty overview instead of invented results', async () => {
    emptyWorkspace();
    renderApp();
    expect(await screen.findByText('No experiments yet')).toBeInTheDocument();
    expect(screen.queryByRole('note', { name: 'Demo limitations' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Backend is not deployed|not a connected backend/i)).not.toBeInTheDocument();
    expect(screen.getByText('No synthetic scores are shown.', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Configure provider' })).toBeInTheDocument();
  });

  it('keeps backend-free preview claims out of every connected Local destination and introduction', async () => {
    emptyWorkspace();
    vi.spyOn(api, 'providers').mockResolvedValue([]);
    vi.spyOn(api, 'models').mockResolvedValue([]);
    vi.spyOn(api, 'suites').mockResolvedValue([]);
    vi.spyOn(api, 'arenaExperiments').mockResolvedValue([]);
    const user = renderApp();
    await screen.findByText('No experiments yet');
    for (const name of ['Overview', 'Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history',
      'Intelligence surfaces', 'Persian Benchmark', 'Response Diff', 'Blind Arena', 'AI Autopsy', 'Cost Optimizer', 'Regression Monitor', 'Community', 'Settings']) {
      await user.click(within(screen.getByRole('complementary', { name: 'Workspace navigation' })).getByRole('button', { name, exact: true }));
      expect(screen.getByRole('heading', { name, level: 1, exact: true })).toBeInTheDocument();
      expect(screen.queryByText(/Backend is not deployed|no backend|not connected to analysis APIs|not a connected backend|no providers connected in this preview/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('note', { name: 'Demo limitations' })).not.toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: 'About PULSE & the maker' }));
    const intro = screen.getByRole('dialog');
    expect(intro).toHaveTextContent('Your workspace. Your backend.');
    expect(intro).toHaveTextContent('This edition uses your configured backend.');
    expect(intro).not.toHaveTextContent(/no backend|not connected|Pages|not deployed|No model calls, saved data/i);
    expect(screen.queryByRole('button', { name: 'About this demo' })).not.toBeInTheDocument();
  });

  it('renders API errors and keeps the access form reachable', async () => {
    vi.spyOn(api, 'overview').mockRejectedValue(new Error('Workspace access required.'));
    vi.spyOn(api, 'experiments').mockResolvedValue([]);
    const user = renderApp();
    expect(await screen.findByText('Could not load this surface')).toBeInTheDocument();
    expect(screen.getByText('Workspace access required.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Workspace access' }));
    expect(screen.getByRole('dialog', { name: 'Workspace access' })).toBeInTheDocument();
    expect(screen.getByLabelText('Workspace token')).toBeInTheDocument();
  });

  it('turns a real 401 into a bilingual unlock step and recovers with memory-only access without replaying actions', async () => {
    const calls: { path: string; method?: string; token: string | null }[] = [];
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string, options?: RequestInit) => {
      const token = new Headers(options?.headers).get('X-Pulse-Admin-Token');
      calls.push({ path: input, method: options?.method, token });
      const body = token === 'valid-fixture-token' ? input.includes('overview') ? {
        providers_count: 0, models_count: 0, experiments_count: 0, runs_count: 0,
        mean_latency_ms: null, total_estimated_cost: null, recent_experiments: [], recent_alerts: [], notice: 'Only observed metrics are available.',
      } : [] : { detail: 'private server rejection, never display' };
      return new Response(JSON.stringify(body), { status: token === 'valid-fixture-token' ? 200 : 401 });
    }));
    const user = renderApp();
    expect(await screen.findByRole('heading', { name: 'Unlock your local workspace', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Could not load this surface')).not.toBeInTheDocument();
    expect(screen.queryByText(/private server rejection/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    expect(screen.getByRole('heading', { name: 'ورود به فضای کاری محلی' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'وارد کردن توکن فضای کاری' }));
    expect(screen.getByLabelText('توکن فضای کاری')).toHaveFocus();
    await user.type(screen.getByLabelText('توکن فضای کاری'), 'wrong-fixture-token');
    await user.click(screen.getByRole('button', { name: 'اعمال دسترسی' }));
    expect(await screen.findByText('سرور این توکن را نپذیرفت. مقدار PULSE_ADMIN_TOKEN همین سرور را بررسی و دوباره وارد کنید.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'وارد کردن توکن فضای کاری' }));
    await user.type(screen.getByLabelText('توکن فضای کاری'), 'valid-fixture-token');
    await user.click(screen.getByRole('button', { name: 'اعمال دسترسی' }));
    expect(await screen.findByText('هنوز آزمایشی وجود ندارد')).toBeInTheDocument();
    expect(calls.every(call => !call.method || call.method === 'GET')).toBe(true);
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('navigates to the provider empty state and provider form', async () => {
    emptyWorkspace();
    vi.spyOn(api, 'providers').mockResolvedValue([]);
    const user = renderApp();
    await screen.findByText('No experiments yet');
    await user.click(screen.getByRole('button', { name: 'Configure provider' }));
    expect(await screen.findByText('No providers configured')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add your first provider' }));
    expect(screen.getByRole('dialog', { name: 'Add provider' })).toBeInTheDocument();
    expect(screen.getByLabelText('API key')).toHaveAttribute('type', 'password');
  });

  it('connects the local arena selector but does not create a session automatically', async () => {
    emptyWorkspace();
    vi.spyOn(api, 'arenaExperiments').mockResolvedValue([]);
    const start = vi.spyOn(api, 'startArena');
    const user = renderApp();
    await screen.findByText('No experiments yet');
    await user.click(screen.getByRole('button', { name: 'Blind Arena' }));
    expect(await screen.findByText('No finished multi-model experiment is available.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start blind review' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Prefer A', exact: true })).not.toBeInTheDocument();
    expect(start).not.toHaveBeenCalled();
  });

  it('removes already-rendered private query data when workspace access changes', async () => {
    emptyWorkspace();
    const user = renderApp();
    await screen.findByText('Only observed metrics are available.');
    vi.mocked(api.overview).mockRejectedValue(new Error('New access rejected'));
    await user.click(screen.getByRole('button', { name: 'Workspace access' }));
    await user.click(screen.getByRole('button', { name: 'Clear access' }));
    expect(await screen.findByText('New access rejected')).toBeInTheDocument();
    expect(screen.queryByText('Only observed metrics are available.')).not.toBeInTheDocument();
  });
});

// These are unit fixtures, never bundled demo observations or live-provider calls.
const provider: Provider = { id: 1, name: 'Private gateway', kind: 'openai_compatible', base_url: 'https://gateway.example/v1' };
const model: Model = { id: 1, provider_id: 1, provider_name: provider.name, provider_kind: provider.kind, name: 'Private model', model_identifier: 'exact-model-id', capabilities: {}, input_price_per_million: null, output_price_per_million: null, enabled: true };
const suite: Suite = { id: 1, name: 'Private suite', description: 'Untranslated authored description', is_public: false, created_at: '2026-01-01T00:00:00Z', cases: [{ id: 1, name: 'Private case', category: 'custom-category', prompt: 'User-authored prompt', expected_answer: null, evaluation_method: 'none', evaluation_criteria: null, language: 'en' }] };

describe('Persian local workspace', () => {
  it('does not gate local entry and reuses the creator introduction without implying the local backend is disconnected', async () => {
    emptyWorkspace();
    const user = renderApp();
    await screen.findByText('No experiments yet');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    await user.click(screen.getByRole('button', { name: 'درباره PULSE و سازنده' }));
    expect(screen.getByRole('dialog', { name: 'با PULSE و سازنده‌اش آشنا شوید.' })).toHaveTextContent('فضای کاری شما؛ بک‌اند شما.');
    await user.click(screen.getByRole('button', { name: 'شروع کاوش PULSE' }));
    await user.click(screen.getByRole('button', { name: 'دسترسی فضای کاری', exact: true }));
    expect(screen.getByRole('dialog', { name: 'دسترسی فضای کاری' })).toBeInTheDocument();
    expect(screen.getByLabelText('توکن فضای کاری')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'اعمال دسترسی' })).toBeDisabled();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
  });

  it('localizes provider, model and suite forms without altering submitted identities or authored cases', async () => {
    emptyWorkspace();
    vi.spyOn(api, 'providers').mockResolvedValue([provider]);
    vi.spyOn(api, 'models').mockResolvedValue([model]);
    vi.spyOn(api, 'suites').mockResolvedValue([suite]);
    const save = vi.spyOn(api, 'createSuite').mockResolvedValue(suite);
    const user = renderApp();
    await screen.findByText('No experiments yet');
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    await user.click(screen.getByRole('button', { name: 'ارائه‌دهنده‌ها', exact: true }));
    expect(await screen.findByRole('heading', { name: provider.name })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'افزودن ارائه‌دهنده' }));
    expect(screen.getByLabelText('آدرس پایه', { exact: false })).toHaveAttribute('type', 'url');
    expect(screen.getByLabelText('کلید API')).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'بستن پنجره' }));
    await user.click(screen.getByRole('button', { name: 'مدل‌ها', exact: true }));
    expect(await screen.findByText(model.name)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ثبت مدل' }));
    expect(screen.getByLabelText('شناسه دقیق مدل')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('قیمت تأییدنشده را خالی بگذارید. هزینه نامشخص می‌ماند.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'بستن پنجره' }));
    await user.click(screen.getByRole('button', { name: 'آزمایشگاه بنچمارک', exact: true }));
    await screen.findByText(suite.name);
    expect(screen.getByText(suite.description)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'اجرای آزمایش', exact: true }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'مجموعه جدید', exact: true }));
    await user.type(screen.getByLabelText('نام مجموعه'), 'Authored suite');
    await user.type(screen.getByLabelText('توضیحات'), 'Authored description');
    await user.type(screen.getByLabelText('نام مورد'), 'Authored case');
    await user.type(screen.getByLabelText('پرسش'), 'پرسش کاربر بدون ترجمه');
    await user.selectOptions(screen.getByLabelText('زبان', { exact: false }), 'fa');
    await user.click(screen.getByRole('button', { name: 'ساخت مجموعه', exact: true }));
    expect(save).toHaveBeenCalledWith({ name: 'Authored suite', description: 'Authored description', cases: [{ name: 'Authored case', category: 'general', prompt: 'پرسش کاربر بدون ترجمه', expected_answer: null, evaluation_method: 'none', evaluation_criteria: null, language: 'fa' }] }, expect.anything());
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('distinguishes catalog access from verified generation', async () => {
    emptyWorkspace();
    vi.spyOn(api, 'providers').mockResolvedValue([provider]);
    const check = vi.spyOn(api, 'testProvider').mockResolvedValue({ ok: true, models: ['exact-model-id'], message: 'Model listing succeeded; generation capabilities are not yet verified' });
    const user = renderApp();
    await screen.findByText('No experiments yet');
    await user.click(screen.getByRole('button', { name: 'Providers', exact: true }));
    await screen.findByRole('heading', { name: provider.name });
    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Catalog reachable · 1 models')).toBeInTheDocument();
    expect(screen.getByText('Model listing succeeded; generation capabilities are not yet verified')).toBeInTheDocument();
    expect(check).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('verified', { exact: true })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    expect(screen.getByText('دریافت فهرست مدل‌ها موفق بود؛ توانایی تولید پاسخ هنوز تأیید نشده است')).toBeInTheDocument();
  });

  it('submits explicit streaming/output limits and preserves ordinary defaults independently of interface language', async () => {
    emptyWorkspace();
    vi.spyOn(api, 'models').mockResolvedValue([model]);
    vi.spyOn(api, 'suites').mockResolvedValue([suite]);
    const run = vi.spyOn(api, 'createExperiment').mockRejectedValue(new Error('Controlled fixture: no request was sent'));
    const user = renderApp();
    await screen.findByText('No experiments yet');
    await user.click(screen.getByRole('button', { name: 'Benchmark Lab', exact: true }));
    await screen.findByText(suite.name);
    await user.click(screen.getByRole('button', { name: /Run this suite/ }));
    expect(screen.getByLabelText('Response mode', { exact: false })).toHaveValue('standard');
    expect(screen.getByLabelText('Maximum output tokens (optional)', { exact: false })).toHaveValue(null);
    await user.selectOptions(screen.getByLabelText('Response mode', { exact: false }), 'stream');
    await user.type(screen.getByLabelText('Maximum output tokens (optional)', { exact: false }), '32');
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    expect(screen.getByLabelText('روش دریافت پاسخ', { exact: false })).toHaveValue('stream');
    expect(screen.getByText('استریم زمان تا اولین متن را اندازه می‌گیرد. مصرف توکن و هزینهٔ تخمینی در این مبدل نامشخص می‌مانند.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'شروع آزمایش', exact: true }));
    expect(run).toHaveBeenLastCalledWith({ suite_id: 1, model_ids: [1], repetitions: 1, stream: true, request_parameters: { max_tokens: 32 } }, expect.anything());
    await screen.findByText('Controlled fixture: no request was sent');
    expect(run).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'بستن پنجره' }));
    await user.click(screen.getByRole('button', { name: 'اجرای آزمایش', exact: true }));
    expect(screen.getByLabelText('روش دریافت پاسخ', { exact: false })).toHaveValue('standard');
    expect(screen.getByLabelText('سقف توکن خروجی (اختیاری)', { exact: false })).toHaveValue(null);
    await user.click(screen.getByRole('button', { name: 'شروع آزمایش', exact: true }));
    expect(run).toHaveBeenLastCalledWith({ suite_id: 1, model_ids: [1], repetitions: 1, stream: false, request_parameters: {} }, expect.anything());
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('shows translated persisted statuses and preserves record identities in history', async () => {
    emptyWorkspace();
    vi.mocked(api.experiments).mockResolvedValue([{ id: 'test-experiment-identity', suite_id: 1, status: 'completed_with_errors', repetitions: 1, model_ids: [1], execution_parameters: { case_count: 1 }, created_at: '2026-01-01T00:00:00Z', started_at: null, completed_at: null, error: null, runs: [] }]);
    const user = renderApp();
    await screen.findByText('test-exp…');
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    await user.click(screen.getByRole('button', { name: 'تاریخچه آزمایش‌ها', exact: true }));
    expect(await screen.findByText('کامل‌شده با خطا')).toBeInTheDocument();
    expect(screen.getByText('test-experim…')).toBeInTheDocument();
  });
});
