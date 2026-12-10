import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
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
    expect(screen.getByText('No synthetic scores are shown.', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Configure provider' })).toBeInTheDocument();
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

  it('does not pretend an unfinished advanced UI is implemented', async () => {
    emptyWorkspace();
    const user = renderApp();
    await screen.findByText('No experiments yet');
    await user.click(screen.getByRole('button', { name: 'Blind Arena' }));
    expect(screen.getByRole('complementary', { name: 'Blind Arena availability' })).toHaveTextContent('UI preview · not connected to analysis APIs');
    expect(screen.getByRole('button', { name: 'Prefer A', exact: true })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Prefer B', exact: true })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '03 Reveal', exact: true }));
    expect(screen.getByRole('heading', { name: 'Reveal only after a recorded vote.' })).toBeInTheDocument();
    expect(screen.getAllByText('Identity withheld')).toHaveLength(2);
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
    await user.click(screen.getByRole('button', { name: 'مجموعه جدید' }));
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
