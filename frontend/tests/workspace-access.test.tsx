import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceAccess } from '../src/components/WorkspaceAccess';
import { api, setWorkspaceToken } from '../src/services/api';

function renderAccess() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['private-evidence'], { confidential: true });
  const done = vi.fn();
  render(<QueryClientProvider client={client}><WorkspaceAccess onDone={done} /></QueryClientProvider>);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
  return { client, done, user: userEvent.setup() };
}

describe('Workspace access', () => {
  it('keeps credentials in memory, clears the input and cached evidence on apply', async () => {
    const { client, done, user } = renderAccess();
    const input = screen.getByLabelText('Workspace token');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByRole('button', { name: 'Apply access' })).toBeDisabled();
    await user.type(input, 'test-access-token');
    await user.click(screen.getByRole('button', { name: 'Apply access' }));
    expect(done).toHaveBeenCalledOnce();
    expect(input).toHaveValue('');
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    await api.models();
    expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).get('X-Pulse-Admin-Token')).toBe('test-access-token');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('clears existing access and cached evidence without requiring an input', async () => {
    setWorkspaceToken('old-access');
    const { client, done, user } = renderAccess();
    await user.click(screen.getByRole('button', { name: 'Clear access' }));
    expect(done).toHaveBeenCalledOnce();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    await api.models();
    expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).has('X-Pulse-Admin-Token')).toBe(false);
  });
});
