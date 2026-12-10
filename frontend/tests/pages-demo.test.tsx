import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// setup.ts also loads the API module; reload it with the demo config mocked.
vi.hoisted(() => { vi.resetModules(); });
vi.mock('../src/config', async (original) => ({
  ...await original<typeof import('../src/config')>(),
  isDemo: true,
}));

import App from '../src/App';
import { WorkspaceAccess } from '../src/components/WorkspaceAccess';
import { api, setWorkspaceToken } from '../src/services/api';

beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); });

async function renderDemo(welcome = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
  const user = userEvent.setup();
  if (!welcome) await user.click(screen.getByRole('button', { name: 'Explore PULSE' }));
  return user;
}

describe('GitHub Pages static demo', () => {
  it('declares the backend unavailable and never mounts workspace queries or forms', async () => {
    await renderDemo();
    expect(screen.getByRole('note', { name: 'Demo limitations' })).toHaveTextContent('Backend is not deployed');
    expect(screen.getByRole('heading', { name: 'Overview', exact: true })).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(screen.queryByText('Connected', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Workspace access' })).not.toBeInTheDocument();
    expect(document.querySelector('input, textarea, form')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps every navigation destination readable with mutations and credentials disabled', async () => {
    const user = await renderDemo();
    const destinations = ['Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history',
      'Intelligence surfaces', 'Persian Benchmark', 'Response Diff', 'Blind Arena', 'AI Autopsy',
      'Cost Optimizer', 'Regression Monitor', 'Community', 'Settings'];
    for (const name of destinations) {
      await user.click(within(screen.getByRole('complementary', { name: 'Workspace navigation' })).getByRole('button', { name, exact: true }));
      expect(screen.getByRole('heading', { name, exact: true, level: 1 })).toBeInTheDocument();
      expect(screen.getByRole('note', { name: 'Demo limitations' })).toBeInTheDocument();
      expect(document.querySelector('input, textarea, form')).toBeNull();
    }
    await user.click(screen.getByRole('button', { name: 'Providers', exact: true }));
    expect(screen.getByRole('button', { name: 'Add provider' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Benchmark Lab', exact: true }));
    expect(screen.getByRole('button', { name: 'Run experiment' })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('keeps appearance and animation controls in tab memory only', async () => {
    const user = await renderDemo();
    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    await user.click(screen.getByRole('button', { name: 'Pause animations' }));
    expect(screen.getByRole('button', { name: 'Resume animations' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Resume animations' }));
    expect(screen.getByRole('button', { name: 'Pause animations' })).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('filters local navigation and handles empty keyboard selection without a request', async () => {
    const user = await renderDemo();
    await user.click(screen.getByRole('button', { name: 'Search navigation' }));
    const input = screen.getByRole('combobox', { name: 'Find a page' });
    await user.type(input, 'no-such-surface');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByText(/No surfaces found/)).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, 'Model DNA{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Model DNA', exact: true, level: 1 })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains dimensions with accessible tabs instead of fabricating scores', async () => {
    const user = await renderDemo();
    await user.click(screen.getByRole('button', { name: 'Model DNA', exact: true }));
    const latency = screen.getByRole('tab', { name: 'Latency' });
    latency.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Reliability' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Did the request succeed?');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Task evidence' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('What was the response measured against?');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects every API method before fetch, even with an attempted workspace token', async () => {
    setWorkspaceToken('test-demo-token');
    const calls = [() => api.overview(), () => api.providers(), () => api.models(), () => api.suites(), () => api.experiments(),
      () => api.experiment('example'), () => api.dna(1), () => api.createProvider({}), () => api.testProvider(1),
      () => api.createModel({}), () => api.createSuite({}), () => api.createExperiment({}), () => api.cancel('example'),
      () => api.compare('example', [1, 2]), () => api.arenaExperiments(), () => api.startArena('example'),
      () => api.arenaSessions('example'), () => api.arenaSession('example'), () => api.voteArena('example', 'skip', 3),
      () => api.arenaStatistics('example'), () => api.autopsy(1), () => api.suggestions('example'),
      () => api.optimize('example', { category: 'test', min_quality: null, max_cost: null, priorities: { quality: 1, cost: 0, latency: 0, reliability: 0 } }),
      () => api.regressions(3)];
    for (const call of calls) await expect(call()).rejects.toMatchObject({ status: 503, message: expect.stringContaining('Backend is not deployed') });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('defensively refuses to show the access form when mounted directly', () => {
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><WorkspaceAccess onDone={vi.fn()}/></QueryClientProvider>);
    expect(screen.queryByLabelText('Workspace token')).not.toBeInTheDocument();
    expect(screen.getByText(/Do not enter tokens or provider keys/)).toBeInTheDocument();
  });
});
