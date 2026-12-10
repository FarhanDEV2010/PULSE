import type { ArenaExperiment, ArenaSession, ArenaSessionSummary, ArenaStatistics, Autopsy, Comparison, Optimization, OptimizerInput, Regressions, Suggestions } from '../types/analysis';
import type { DNA, Experiment, Model, Overview, Provider, Suite } from '../types/api';
import { DEMO_NOTICE, isDemo } from '../config';

const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
// Deliberately memory-only: never persist workspace tokens or embed them in Vite builds.
let workspaceToken = '';
type WorkspaceAccessState = 'required' | 'rejected' | null;
let accessState: WorkspaceAccessState = null;
let accessRevision = 0;
const accessListeners = new Set<() => void>();
function updateAccessState(next: WorkspaceAccessState): void {
  if (accessState === next) return;
  accessState = next;
  accessListeners.forEach(listener => listener());
}
export const getWorkspaceAccessState = (): WorkspaceAccessState => isDemo ? null : accessState;
export function subscribeWorkspaceAccess(listener: () => void): () => void {
  accessListeners.add(listener);
  return () => { accessListeners.delete(listener); };
}
export function setWorkspaceToken(token: string): void {
  workspaceToken = isDemo ? '' : token.trim();
  accessRevision += 1;
  updateAccessState(null);
}

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); this.name = 'ApiError'; }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  // Defense in depth: even an accidentally mounted full-workspace component
  // cannot contact a backend or send credentials from the public static demo.
  if (isDemo) throw new ApiError(DEMO_NOTICE, 503);
  const revision = accessRevision;
  const sentToken = workspaceToken;
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  if (sentToken) headers.set('X-Pulse-Admin-Token', sentToken);
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { ...options, headers, redirect: 'error' });
  } catch {
    throw new Error('PULSE API is unreachable. Check that the API and reverse proxy are running.');
  }
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    if (response.status === 401) {
      // Ignore a late failure from an older access attempt. Never persist tokens
      // or accept a server's arbitrary body as authentication instructions.
      if (revision === accessRevision) updateAccessState(sentToken ? 'rejected' : 'required');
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
  if (revision === accessRevision) updateAccessState(null);
  return response.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
export const api = {
  overview: () => request<Overview>('/overview'),
  providers: () => request<Provider[]>('/providers'),
  models: () => request<Model[]>('/models'),
  suites: () => request<Suite[]>('/benchmarks'),
  experiments: () => request<Experiment[]>('/experiments?limit=200'),
  experiment: (id: string) => request<Experiment>(`/experiments/${encodeURIComponent(id)}`),
  dna: (id: number) => request<DNA>(`/models/${id}/dna`),
  createProvider: (body: unknown) => request<Provider>('/providers', json('POST', body)),
  testProvider: (id: number) => request<{ ok: boolean; message?: string; models?: string[] }>(`/providers/${id}/test`, { method: 'POST' }),
  createModel: (body: unknown) => request<Model>('/models', json('POST', body)),
  createSuite: (body: unknown) => request<Suite>('/benchmarks', json('POST', body)),
  createExperiment: (body: unknown) => request<Experiment>('/experiments', json('POST', body)),
  compare: (experiment_id: string, model_ids: number[]) => request<Comparison>('/comparisons', json('POST', { experiment_id, model_ids })),
  arenaExperiments: () => request<ArenaExperiment[]>('/arena/experiments'),
  startArena: (experiment_id: string) => request<ArenaSession>('/arena/sessions/start', json('POST', { experiment_id })),
  arenaSessions: (id: string) => request<ArenaSessionSummary[]>(`/arena/experiments/${encodeURIComponent(id)}/sessions`),
  arenaSession: (id: string) => request<ArenaSession>(`/arena/sessions/${encodeURIComponent(id)}`),
  voteArena: (id: string, choice: 'a' | 'b' | 'tie' | 'skip', confidence: number) => request<ArenaSession>(`/arena/sessions/${encodeURIComponent(id)}/vote`, json('POST', { choice, confidence })),
  arenaStatistics: (id: string) => request<ArenaStatistics>(`/arena/experiments/${encodeURIComponent(id)}/statistics`),
  autopsy: (id: number) => request<Autopsy>(`/runs/${id}/autopsy`),
  suggestions: (id: string) => request<Suggestions>(`/experiments/${encodeURIComponent(id)}/adaptive-suggestions`),
  optimize: (id: string, body: OptimizerInput) => request<Optimization>(`/optimizer?experiment_id=${encodeURIComponent(id)}`, json('POST', body)),
  regressions: (minimum: number) => request<Regressions>(`/regressions?minimum_samples=${minimum}`),
  cancel: (id: string) => request(`/experiments/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
};
