import { describe, expect, it, vi } from 'vitest';
import { api, ApiError, setWorkspaceToken } from '../src/services/api';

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

  it('explains network failures without leaking transport details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private transport diagnostic')));
    await expect(api.overview()).rejects.toThrow('PULSE API is unreachable');
  });
});
