import { describe, expect, it, vi } from 'vitest';
import { api, ApiError, getWorkspaceAccessState, setWorkspaceToken, subscribeWorkspaceAccess } from '../src/services/api';

function respond(body: unknown, status = 200) {
  return vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json' },
  })));
}

describe('API client', () => {
  it('uses proxy-relative routes and refuses redirects', async () => {
    respond([]);
    expect(await api.providers()).toEqual([]);
    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/v1/providers');
    expect(options?.redirect).toBe('error');
    expect(new Headers(options?.headers).has('X-Pulse-Admin-Token')).toBe(false);
  });

  it('adds and clears a trimmed workspace token without persisting it', async () => {
    respond([]);
    setWorkspaceToken('  test-workspace-token  ');
    await api.models();
    expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).get('X-Pulse-Admin-Token'))
      .toBe('test-workspace-token');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    setWorkspaceToken('');
    await api.models();
    expect(new Headers(vi.mocked(fetch).mock.calls[1][1]?.headers).has('X-Pulse-Admin-Token')).toBe(false);
  });

  it('sends JSON mutations and encodes path identifiers', async () => {
    respond({ id: 'created' });
    const payload = { name: 'Suite', cases: [] };
    await api.createSuite(payload);
    const [, options] = vi.mocked(fetch).mock.calls[0];
    expect(options?.method).toBe('POST');
    expect(options?.body).toBe(JSON.stringify(payload));
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json');
    await api.experiment('id/with space');
    expect(vi.mocked(fetch).mock.calls[1][0]).toBe('/api/v1/experiments/id%2Fwith%20space');
  });

  it('gives an actionable authentication error without echoing the server body', async () => {
    respond({ detail: 'server-body-not-for-display' }, 401);
    await expect(api.overview()).rejects.toMatchObject({
      name: 'ApiError', status: 401, message: expect.stringContaining('Workspace access'),
    });
    await expect(api.overview()).rejects.not.toThrow('server-body-not-for-display');
  });

  it('reports missing or rejected access without persisting credentials and stops notifying after unsubscribe', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeWorkspaceAccess(listener);
    try {
      respond({ detail: 'do not display this server body' }, 401);
      await expect(api.overview()).rejects.toMatchObject({ status: 401 });
      expect(getWorkspaceAccessState()).toBe('required');
      expect(listener).toHaveBeenCalledTimes(1);
      setWorkspaceToken('fixture-wrong-token');
      expect(getWorkspaceAccessState()).toBeNull();
      await expect(api.models()).rejects.toMatchObject({ status: 401 });
      expect(getWorkspaceAccessState()).toBe('rejected');
      unsubscribe();
      const count = listener.mock.calls.length;
      setWorkspaceToken('');
      expect(listener).toHaveBeenCalledTimes(count);
      expect(localStorage.length + sessionStorage.length).toBe(0);
    } finally { unsubscribe(); }
  });

  it('ignores a late unauthorized response from a previous token attempt', async () => {
    let resolve!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => new Promise<Response>(done => { resolve = done; })));
    const oldRequest = api.overview();
    setWorkspaceToken('new-fixture-access');
    resolve(new Response('{"detail":"old token rejected"}', { status: 401 }));
    await expect(oldRequest).rejects.toMatchObject({ status: 401 });
    expect(getWorkspaceAccessState()).toBeNull();
  });

  it('clears the access requirement only after a current authenticated read succeeds', async () => {
    respond({}, 401);
    await expect(api.overview()).rejects.toMatchObject({ status: 401 });
    expect(getWorkspaceAccessState()).toBe('required');
    respond([]);
    await api.models();
    expect(getWorkspaceAccessState()).toBeNull();
  });

  it('formats FastAPI field validation errors', async () => {
    respond({ detail: [{ loc: ['body', 'base_url'], msg: 'Invalid endpoint' }, { msg: 'Missing field' }] }, 422);
    await expect(api.createProvider({})).rejects.toEqual(new ApiError(
      'body.base_url: Invalid endpoint; Request: Missing field', 422,
    ));
  });

  it('preserves string API errors and handles non-JSON proxy failures', async () => {
    respond({ detail: 'Rate limit exceeded' }, 429);
    await expect(api.models()).rejects.toMatchObject({ status: 429, message: 'Rate limit exceeded' });
    vi.mocked(fetch).mockResolvedValueOnce(new Response('<html>proxy error</html>', { status: 502 }));
    await expect(api.models()).rejects.toMatchObject({ status: 502, message: 'Request failed (502)' });
  });

  it.each([
    { name: 'comparison', call: () => api.compare('experiment-fixture', [9, 4]), path: '/comparisons', body: { experiment_id: 'experiment-fixture', model_ids: [9, 4] } },
    { name: 'blind experiment list', call: () => api.arenaExperiments(), path: '/arena/experiments' },
    { name: 'blind start', call: () => api.startArena('experiment-fixture'), path: '/arena/sessions/start', body: { experiment_id: 'experiment-fixture' } },
    { name: 'session list', call: () => api.arenaSessions('id/with space'), path: '/arena/experiments/id%2Fwith%20space/sessions' },
    { name: 'saved session', call: () => api.arenaSession('id/with space'), path: '/arena/sessions/id%2Fwith%20space' },
    { name: 'single vote', call: () => api.voteArena('id/with space', 'skip', 4), path: '/arena/sessions/id%2Fwith%20space/vote', body: { choice: 'skip', confidence: 4 } },
    { name: 'review statistics', call: () => api.arenaStatistics('id/with space'), path: '/arena/experiments/id%2Fwith%20space/statistics' },
    { name: 'failure evidence', call: () => api.autopsy(42), path: '/runs/42/autopsy' },
    { name: 'follow-up suggestions', call: () => api.suggestions('id/with space'), path: '/experiments/id%2Fwith%20space/adaptive-suggestions' },
    { name: 'optimizer', call: () => api.optimize('id/with space', { category: 'general', min_quality: null, max_cost: 0.01, priorities: { quality: 1, cost: 2, latency: 0, reliability: 0 } }), path: '/optimizer?experiment_id=id%2Fwith%20space', body: { category: 'general', min_quality: null, max_cost: 0.01, priorities: { quality: 1, cost: 2, latency: 0, reliability: 0 } } },
    { name: 'descriptive history', call: () => api.regressions(5), path: '/regressions?minimum_samples=5' },
  ])('routes $name to a single guarded workspace request', async ({ call, path, body }) => {
    respond({ fixture: true });
    setWorkspaceToken('test-analysis-token');
    expect(await call()).toEqual({ fixture: true });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe(`/api/v1${path}`);
    expect(options?.method).toBe(body ? 'POST' : undefined);
    expect(options?.body).toBe(body ? JSON.stringify(body) : undefined);
    expect(options?.redirect).toBe('error');
    expect(new Headers(options?.headers).get('X-Pulse-Admin-Token')).toBe('test-analysis-token');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('does not retry failed analysis or vote transport', async () => {
    respond({ detail: 'Arena session has already been voted' }, 409);
    await expect(api.voteArena('fixture', 'a', 3)).rejects.toMatchObject({ status: 409 });
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.mocked(fetch).mockRejectedValueOnce(new Error('transport detail'));
    await expect(api.compare('fixture', [1, 2])).rejects.toThrow('PULSE API is unreachable');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('explains network failures without leaking transport details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private transport diagnostic')));
    await expect(api.overview()).rejects.toThrow('PULSE API is unreachable');
  });
});
