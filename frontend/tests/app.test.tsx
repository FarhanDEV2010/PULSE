import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { api } from '../src/services/api';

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
