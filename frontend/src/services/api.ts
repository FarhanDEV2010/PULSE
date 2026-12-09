import type { DNA, Experiment, Model, Overview, Provider, Suite } from '../types/api';
import { DEMO_NOTICE, isDemo } from '../config';

const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
// Deliberately memory-only: never persist workspace tokens or embed them in Vite builds.
let workspaceToken = '';
export function setWorkspaceToken(token: string): void { workspaceToken = isDemo ? '' : token.trim(); }

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); this.name = 'ApiError'; }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  // Defense in depth: even an accidentally mounted full-workspace component
  // cannot contact a backend or send credentials from the public static demo.
  if (isDemo) throw new ApiError(DEMO_NOTICE, 503);
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  if (workspaceToken) headers.set('X-Pulse-Admin-Token', workspaceToken);
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { ...options, headers, redirect: 'error' });
  } catch {
    throw new Error('PULSE API is unreachable. Check that the API and reverse proxy are running.');
  }
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    if (response.status === 401) {
      throw new ApiError('Workspace access required. Use Workspace access to enter your PULSE_ADMIN_TOKEN.', 401);
    }
    const detail = data && typeof data === 'object' && 'detail' in data ? data.detail : null;
    let message = `Request failed (${response.status})`;
    if (typeof detail === 'string') message = detail;
    else if (Array.isArray(detail)) {
      message = detail.map((item: { loc?: (string | number)[]; msg?: string }) =>
        `${item.loc?.join('.') || 'Request'}: ${item.msg || 'Invalid value'}`).join('; ');
    }
    throw new ApiError(message, response.status);
  }
  return response.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
export const api = {
  overview: () => request<Overview>('/overview'),
  providers: () => request<Provider[]>('/providers'),
  models: () => request<Model[]>('/models'),
  suites: () => request<Suite[]>('/benchmarks'),
  experiments: () => request<Experiment[]>('/experiments'),
  experiment: (id: string) => request<Experiment>(`/experiments/${encodeURIComponent(id)}`),
  dna: (id: number) => request<DNA>(`/models/${id}/dna`),
  createProvider: (body: unknown) => request<Provider>('/providers', json('POST', body)),
  testProvider: (id: number) => request<{ ok: boolean; message?: string; models?: string[] }>(`/providers/${id}/test`, { method: 'POST' }),
  createModel: (body: unknown) => request<Model>('/models', json('POST', body)),
  createSuite: (body: unknown) => request<Suite>('/benchmarks', json('POST', body)),
  createExperiment: (body: unknown) => request<Experiment>('/experiments', json('POST', body)),
  cancel: (id: string) => request(`/experiments/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
};
