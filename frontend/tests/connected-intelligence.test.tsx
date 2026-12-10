import { focusManager, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { api } from '../src/services/api';
import type { Experiment, Run } from '../src/types/api';
import type { ArenaSession, Autopsy, Comparison, Optimization, Regressions, Summary } from '../src/types/analysis';

const run = (id: number, modelId: number, modelName: string, response: string | null = 'stored response', status = 'success'): Run => ({
  id, experiment_id: 'connected-test-experiment', case_id: 1, case_name: 'Stored case', category: 'general',
  model_id: modelId, model_name: modelName, model_identifier: `${modelName}-id`, repetition: 1,
  prompt_variant: 'original', status, response, error: status === 'error' ? 'Provider returned HTTP 400' : null,
  latency_ms: 100, ttft_ms: null, input_tokens: null, output_tokens: null, estimated_cost: null,
  score: response ? 100 : null, score_method: response ? 'exact_match' : 'unscored', failure_categories: [],
  created_at: '2026-01-01T00:00:00Z',
});

const first = run(11, 1, 'Model Alpha', 'same stored output');
const second = run(12, 2, 'Model Beta', 'same stored output');
const experiment: Experiment = {
  id: 'connected-test-experiment', suite_id: 1, status: 'completed', repetitions: 1, model_ids: [1, 2],
  execution_parameters: {
    suite_name: 'Stored fixture suite', case_count: 1,
    cases: [{ id: 1, name: 'Stored case', category: 'general', prompt: 'Authored prompt stays unchanged', expected_answer: 'same stored output', evaluation_method: 'exact_match', language: 'en' }],
    prompt_variations: {}, stream: false,
  }, created_at: '2026-01-01T00:00:00Z', started_at: null, completed_at: '2026-01-01T00:01:00Z', error: null,
  runs: [first, second],
};

const overview = {
  providers_count: 1, models_count: 2, experiments_count: 1, runs_count: 2,
  mean_latency_ms: 100, total_estimated_cost: null, recent_experiments: [experiment], recent_alerts: [],
  notice: 'Only observed metrics are available.',
};

const comparison: Comparison = {
  experiment_id: experiment.id,
  comparisons: [{
    case_id: 1, case_name: 'Stored case', prompt: 'Authored prompt stays unchanged', repetition: 1, variant: 'original',
    run_a_id: 11, run_b_id: 12, model_a_id: 1, model_b_id: 2, model_a: 'Model Alpha', model_b: 'Model Beta',
    response_a: 'same stored output', response_b: 'same stored output', score_a: 100, score_b: 100,
    status_a: 'success', status_b: 'success', error_a: null, error_b: null,
    diff: { lexical_similarity: 1, only_in_a: [], only_in_b: [], identical: true, canonical_json_equal: null, line_count_a: 1, line_count_b: 1, methodology: 'fixture' },
  }], model_summaries: [], methodology: 'fixture',
};

const arenaBeforeVote: ArenaSession = {
  id: 'arena-fixture', choice: null, confidence: null, voted: false,
  case: { category: 'general', prompt: 'Authored prompt stays unchanged', expected_answer: 'same stored output' },
  A: { response: 'same stored output' }, B: { response: 'same stored output' }, methodology: 'fixture',
};
const arenaAfterVote: ArenaSession = {
  ...arenaBeforeVote, choice: 'skip', confidence: 3, voted: true,
  reveal: { A: { model_name: 'Model Alpha', model_identifier: 'Model Alpha-id' }, B: { model_name: 'Model Beta', model_identifier: 'Model Beta-id' } },
};

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
  return userEvent.setup();
}

function connectedWorkspace() {
  // Any endpoint not explicitly mocked must fail closed, never reach a real backend.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected test transport')));
  vi.spyOn(api, 'overview').mockResolvedValue(overview);
  vi.spyOn(api, 'experiments').mockResolvedValue([experiment]);
  vi.spyOn(api, 'experiment').mockResolvedValue(experiment);
}

async function openSurface(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole('button', { name: 'Intelligence surfaces' }));
  await user.click(screen.getByRole('button', { name: new RegExp(`${name}.*Inspect|${name}.*Open`) }));
}

describe('Connected Local intelligence workbenches', () => {
  it('compares explicitly selected stored models and preserves authored text', async () => {
    connectedWorkspace();
    const compare = vi.spyOn(api, 'compare').mockResolvedValue(comparison);
    const user = renderApp();
    await screen.findByRole('heading', { name: 'Overview' });
    await openSurface(user, 'Response Diff');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    await user.selectOptions(screen.getByLabelText('Model A'), '1');
    await user.selectOptions(screen.getByLabelText('Model B'), '2');
    await user.click(screen.getByRole('button', { name: 'Compare stored responses' }));
    expect(compare).toHaveBeenCalledWith(experiment.id, [1, 2]);
    expect(await screen.findByText('Authored prompt stays unchanged')).toBeInTheDocument();
    expect(screen.getAllByText('same stored output', { exact: true }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Identical', { exact: true })).toBeInTheDocument();
  });

  it('starts blind review only on explicit action and reveals identities only after one vote', async () => {
    connectedWorkspace();
    vi.spyOn(api, 'arenaExperiments').mockResolvedValue([{ id: experiment.id, status: 'completed', created_at: experiment.created_at, suite_name: 'Stored fixture suite', case_count: 1 }]);
    vi.spyOn(api, 'arenaSessions').mockResolvedValue([]);
    vi.spyOn(api, 'arenaStatistics').mockResolvedValue({ total_sessions: 0, votes: { a: 0, b: 0, tie: 0, skip: 0 }, confidence_mean: null, limitations: 'fixture' });
    const start = vi.spyOn(api, 'startArena').mockResolvedValue(arenaBeforeVote);
    const vote = vi.spyOn(api, 'voteArena').mockResolvedValue(arenaAfterVote);
    vi.spyOn(api, 'arenaSession').mockResolvedValue(arenaBeforeVote);
    const user = renderApp();
    await screen.findByRole('heading', { name: 'Overview' });
    await openSurface(user, 'Blind Arena');
    const arena = screen.getByRole('main');
    await user.selectOptions(await within(arena).findByLabelText('Stored experiment'), experiment.id);
    expect(start).not.toHaveBeenCalled();
    await user.click(within(arena).getByRole('button', { name: 'Start blind review' }));
    expect(start).toHaveBeenCalledWith(experiment.id);
    expect(within(arena).queryByText('Model Alpha', { exact: true })).not.toBeInTheDocument();
    expect(within(arena).queryByText('Model Beta', { exact: true })).not.toBeInTheDocument();
    await user.click(within(arena).getByRole('button', { name: 'Skip without preference' }));
    expect(vote).toHaveBeenCalledWith('arena-fixture', 'skip', 3);
    expect(await within(arena).findByText('Vote recorded')).toBeInTheDocument();
    expect(within(arena).getByText('Model Alpha', { exact: true })).toBeInTheDocument();
    expect(within(arena).getByText('Model Beta', { exact: true })).toBeInTheDocument();
    expect(within(arena).queryByRole('button', { name: 'Skip without preference' })).not.toBeInTheDocument();
    expect(vote).toHaveBeenCalledTimes(1);
    expect(api.experiment).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows an unmatched comparison honestly and reports API errors without automatic retry', async () => {
    connectedWorkspace();
    const compare = vi.spyOn(api, 'compare').mockResolvedValueOnce({ ...comparison, comparisons: [] })
      .mockRejectedValueOnce(new Error('Choose distinct models included in this experiment'));
    const user = renderApp();
    await openSurface(user, 'Response Diff');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    await user.selectOptions(screen.getByLabelText('Model A'), '1');
    await user.selectOptions(screen.getByLabelText('Model B'), '1');
    expect(screen.getByRole('button', { name: 'Compare stored responses' })).toBeDisabled();
    expect(compare).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText('Model B'), '2');
    await user.click(screen.getByRole('button', { name: 'Compare stored responses' }));
    expect(await screen.findByText(/No matched response pairs/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Compare stored responses' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose distinct models');
    expect(compare).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Measured text differences')).not.toBeInTheDocument();
  });

  it('keeps failed Arena start explicit, without fabricated responses or retry', async () => {
    connectedWorkspace();
    vi.spyOn(api, 'arenaExperiments').mockResolvedValue([{ id: experiment.id, status: 'completed', created_at: experiment.created_at, suite_name: 'Stored fixture suite', case_count: 1 }]);
    vi.spyOn(api, 'arenaSessions').mockResolvedValue([]);
    vi.spyOn(api, 'arenaStatistics').mockResolvedValue({ total_sessions: 0, votes: { a: 0, b: 0, tie: 0, skip: 0 }, confidence_mean: null, limitations: 'fixture' });
    const start = vi.spyOn(api, 'startArena').mockRejectedValue(new Error('No matched successful response pair is available in this experiment'));
    const vote = vi.spyOn(api, 'voteArena');
    const user = renderApp();
    await openSurface(user, 'Blind Arena');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    await user.click(screen.getByRole('button', { name: 'Start blind review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No matched successful response pair');
    expect(start).toHaveBeenCalledTimes(1);
    expect(vote).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Prefer A' })).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('ranks stored candidates on submission and discards rankings when conditions change', async () => {
    connectedWorkspace();
    const summary: Summary = { observed_runs: 1, successful_runs: 1, scored_samples: 1, success_rate: 1, mean_score: 100, mean_latency_ms: 100, mean_ttft_ms: null, total_estimated_cost: null, cost_coverage: 0 };
    const optimization: Optimization = { experiment_id: experiment.id, category: 'general', recommendations: [{ ...summary, model_id: 1, model_name: 'Model Alpha', mean_cost_per_run: null, priority_score: 1 }], excluded: [], notice: 'Stored fixture, not a universal ranking.' };
    const optimize = vi.spyOn(api, 'optimize').mockResolvedValue(optimization);
    const user = renderApp();
    await openSurface(user, 'Cost Optimizer');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    await user.selectOptions(screen.getByLabelText('Measured category'), 'general');
    expect(optimize).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Rank stored candidates' }));
    expect(optimize).toHaveBeenCalledWith(experiment.id, { category: 'general', min_quality: null, max_cost: null, priorities: { quality: 1, latency: 0, reliability: 0, cost: 0 } });
    const results = await screen.findByRole('heading', { name: 'Eligible candidates' });
    const candidate = within(results.parentElement!).getByRole('heading', { name: 'Model Alpha' }).parentElement!;
    expect(within(candidate).getByText('Estimated cost (USD): — · Mean cost per run')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Minimum quality (optional)'), '75');
    expect(screen.queryByRole('heading', { name: 'Eligible candidates' })).not.toBeInTheDocument();
    expect(optimize).toHaveBeenCalledTimes(1);
    await user.clear(screen.getByLabelText('Quality weight'));
    await user.type(screen.getByLabelText('Quality weight'), '0');
    expect(screen.getByRole('button', { name: 'Rank stored candidates' })).toBeDisabled();
    await user.type(screen.getByLabelText('Cost weight'), '1');
    const excluded = { ...summary, model_id: 1, model_name: 'Model Alpha', mean_cost_per_run: null, reason: 'Cost priority requires known pricing and token usage' };
    optimize.mockResolvedValueOnce({ ...optimization, recommendations: [], excluded: [excluded] });
    await user.click(screen.getByRole('button', { name: 'Rank stored candidates' }));
    expect(await screen.findByText('No eligible candidates under these conditions.')).toBeInTheDocument();
    expect(screen.getByText(excluded.reason)).toBeInTheDocument();
    expect(optimize).toHaveBeenLastCalledWith(experiment.id, { category: 'general', min_quality: 75, max_cost: null, priorities: { quality: 0, latency: 0, reliability: 0, cost: 1 } });
  });

  it('reads regression history only when requested and renders comparable evidence or the empty state', async () => {
    connectedWorkspace();
    const previous: Summary = { observed_runs: 3, successful_runs: 3, scored_samples: 3, success_rate: 1, mean_score: 100, mean_latency_ms: 100, mean_ttft_ms: null, total_estimated_cost: null, cost_coverage: 0 };
    const record: Regressions['comparisons'][number] = { model_id: 1, model_name: 'Model Alpha', baseline_id: 'baseline-fixture', experiment_id: experiment.id, baseline_samples: 3, current_samples: 3, date: experiment.created_at, previous, current: { ...previous, mean_score: 80 }, conditions_hash: 'fixture-only', changes: [{ metric: 'quality', previous: 100, current: 80, threshold: '10 absolute points' }] };
    const regressions = vi.spyOn(api, 'regressions').mockResolvedValueOnce({ alerts: [record], comparisons: [record], methodology: 'fixture' })
      .mockResolvedValueOnce({ alerts: [], comparisons: [], methodology: 'fixture' });
    const user = renderApp();
    await openSurface(user, 'Regression Monitor');
    expect(regressions).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Check persisted history' }));
    expect(regressions).toHaveBeenCalledWith(3);
    expect(await screen.findByText('quality: 100 → 80 · 10 absolute points')).toBeInTheDocument();
    expect(screen.getByText(/not significance tests/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Minimum samples per window'), { target: { value: '5' } });
    expect(regressions).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Check persisted history' }));
    expect(regressions).toHaveBeenLastCalledWith(5);
    expect(await screen.findByText(/No compatible history windows meet the sample minimum/)).toBeInTheDocument();
    expect(screen.queryByText('quality: 100 → 80 · 10 absolute points')).not.toBeInTheDocument();
  });

  it('shows stored failure evidence and recommendation-only follow-up without launching anything', async () => {
    connectedWorkspace();
    const failedRun = run(13, 1, 'Model Alpha', null, 'error');
    vi.mocked(api.experiment).mockResolvedValue({ ...experiment, runs: [failedRun] });
    const report: Autopsy = { run_id: failedRun.id, experiment_id: experiment.id, model_identifier: failedRun.model_identifier, test_case: { id: 1, name: 'Stored case', category: 'general', prompt: 'Authored prompt stays unchanged', expected_behavior: 'same stored output' }, response: null, status: 'error', error: failedRun.error, failure_categories: ['provider_error'], supporting_evidence: [{ category: 'provider_error', evidence: 'Recorded transport failure', confidence: 'observed_transport_failure' }], possible_explanations: [{ text: 'Possible, not verified', confidence: 'possible_explanation' }], recommended_follow_up: 'Do not rerun automatically.', methodology: 'fixture' };
    const autopsy = vi.spyOn(api, 'autopsy').mockResolvedValue(report);
    vi.spyOn(api, 'suggestions').mockResolvedValue({ suggestions: [{ trigger: 'provider_error', observed_count: 1, suggested_category: 'reliability', rationale: 'Review controlled follow-up manually.', status: 'recommendation_only' }], methodology: 'fixture' });
    const create = vi.spyOn(api, 'createExperiment');
    const user = renderApp();
    await openSurface(user, 'AI Autopsy');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    await screen.findByText('Recommendation-only follow-up');
    expect(autopsy).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText('Stored run'), String(failedRun.id));
    expect(await screen.findByText('Recorded transport failure')).toBeInTheDocument();
    expect(screen.getByText('Provider returned HTTP 400')).toBeInTheDocument();
    expect(screen.getByText('Unverified possible explanations')).toBeInTheDocument();
    expect(screen.getByText('No stored text')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('uses snapshot Persian metadata independent of interface language and preserves authored text', async () => {
    connectedWorkspace();
    const authored = 'پاسخِ ذخیره‌شده <script>neverExecute()</script>';
    const persianRun = { ...first, response: authored };
    vi.mocked(api.experiment).mockResolvedValue({ ...experiment, execution_parameters: { ...experiment.execution_parameters, cases: [{ id: 1, language: 'fa-IR', name: 'عنوان دلخواه', prompt: 'پرسش دلخواه' }] }, runs: [persianRun] });
    vi.spyOn(api, 'suites').mockResolvedValue([]);
    const user = renderApp();
    await openSurface(user, 'Persian Benchmark');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    const details = (await screen.findByText('Model Alpha', { exact: true })).closest('summary')!;
    await user.click(details);
    expect(screen.getByText(authored, { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تغییر زبان به فارسی' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByText(authored, { exact: true })).toBeInTheDocument();
    expect(document.querySelector('.evidence-text script')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps observed queries dormant on focus and reconnect and refreshes only explicitly', async () => {
    connectedWorkspace();
    const user = renderApp();
    await openSurface(user, 'Response Diff');
    await user.selectOptions(await screen.findByLabelText('Stored experiment'), experiment.id);
    await screen.findByLabelText('Model A');
    await waitFor(() => expect(api.experiment).toHaveBeenCalledTimes(1));
    const initialListCalls = vi.mocked(api.experiments).mock.calls.length;
    try {
      // Exercise React Query's actual lifecycle managers and flush their async
      // subscribers before the explicit refresh, so automatic reads cannot hide
      // inside the expected refresh count.
      await act(async () => {
        focusManager.setFocused(false);
        onlineManager.setOnline(false);
      });
      await act(async () => {
        focusManager.setFocused(true);
        onlineManager.setOnline(true);
      });
      expect(api.experiments).toHaveBeenCalledTimes(initialListCalls);
      expect(api.experiment).toHaveBeenCalledTimes(1);
      await user.click(screen.getByRole('button', { name: 'Refresh experiments' }));
      expect(api.experiments).toHaveBeenCalledTimes(initialListCalls + 1);
      expect(api.experiment).toHaveBeenCalledTimes(1);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      focusManager.setFocused(undefined);
      onlineManager.setOnline(true);
    }
  });
});
