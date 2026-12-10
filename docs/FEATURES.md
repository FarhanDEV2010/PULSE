# Feature coverage and remaining work

This inventory distinguishes implemented API behavior from browser availability. Placeholder navigation is not a finished feature. API documentation is available at `/docs`; all paths below are relative to `/api/v1` unless stated otherwise. Protected requests need `X-Pulse-Admin-Token` when a workspace token is configured.

## Implemented core

| Area | Entry points | Browser / CLI boundary |
| --- | --- | --- |
| Health | `GET /health` (API-prefixed or root), `GET /overview` | Overview, CLI `health`/`overview`; overview alert list remains empty |
| Providers | `GET/POST /providers`, `POST /providers/{id}/test`, `POST /providers/{id}/models/refresh` | Add/list/test in UI; refresh returns identifiers, does not register them automatically |
| Models | `GET/POST /models`, `GET /models/{id}/dna` | Registry and DNA UI, CLI list; capabilities/prices must be explicitly supplied |
| Suites | `GET/POST /benchmarks`, `GET /benchmarks/{id}` | UI creates a suite with one initial case and explicit English/Persian language metadata (default English); API/CLI accept multi-case/language-rich content |
| Experiments | `POST /experiments`, `GET /experiments`, `GET /experiments/{id}`, `POST /experiments/{id}/cancel` | UI launch/repetitions/history/latency-status summary; CLI list/detail; cancellation and advanced request settings API-only |
| Conditions | `request_parameters`, `stream`, `prompt_variations` in experiment creation | API allows bounded `temperature`, `top_p`, `max_tokens`, `seed`; no UI editors yet |
| Exports | `GET /models/{id}/export?format=json\|csv`, `GET /experiments/{id}/report.pdf` | CLI JSON/CSV; no UI download controls; PDF is a minimal summary |
| Access | Shared token gate and process-local rate limiter | UI Workspace access/Settings; CLI token environment variable |

OpenAI, DeepSeek and generic OpenAI-compatible adapters share configurable chat-completions/catalog transport. No hardcoded model catalog, inference prefix or pricing is assumed. A model-list connection test is not generation verification. Streaming collects SSE text internally in the worker; there is no browser live-token stream. Provider adapter interfaces are extensibility points, not support for arbitrary non-compatible protocols.

## Implemented analysis APIs, unfinished analysis UI

| API | Actual behavior |
| --- | --- |
| `POST /comparisons` | Matched persisted responses, reference scores, lexical/literal/JSON differences; no semantic judge |
| `POST /optimizer?experiment_id=...` | Category-based observed candidate ranking with explicit quality/budget/weight conditions |
| `GET /regressions?minimum_samples=3` | Comparable snapshot history with fixed descriptive thresholds; no automated monitoring delivery |
| `GET /runs/{id}/autopsy` | Stored prompt/output and deterministic failure evidence, explicitly unverified possible explanations |
| `GET /experiments/{id}/adaptive-suggestions` | Recommendation-only follow-up templates based on observed failure labels |
| `POST /arena/sessions` | Two selected run IDs, randomized A/B, model fields withheld in the session payload before voting |
| `GET /arena/sessions/{id}`, `POST /arena/sessions/{id}/vote` | Persisted session and single vote/reveal workflow |
| `GET /arena/experiments/{id}/statistics` | Session counts, run-pair preferences, self-reported confidence mean |

Persian Benchmark, Response Diff, Blind Arena, AI Autopsy, Cost Optimizer, Regression Monitor and Community now have distinct, interactive evidence-bound methodology guides in both browser targets. These guides do not fetch runs, execute analysis, generate findings, or replace the connected clients still needed for the analysis APIs. **Settings is implemented only as a workspace access form.** Adding more data alone does not finish those analysis UI surfaces. Experiments display run summaries, not a full evidence/response editor; use the detail API/CLI for complete outputs and snapshots.

## Operational components

- Local SQLite/in-process tasks and explicit Alembic migrations.
- Compose PostgreSQL/Redis/API/worker/Nginx/migration services, secret initialization and static deployment guards.
- Copy-only SQLite adoption with known-schema recognition and data-preservation checks.
- Backend/provider/CLI/helper tests, frontend jsdom tests, disposable migration/production-startup smoke, and configured CI jobs.

These components do not imply locally verified Docker/PostgreSQL/Redis runtime; consult [verification evidence](VERIFICATION.md). Redis `BLPOP` plus a database claim is not an acknowledged queue. Crashes can strand/loss jobs; no automatic retry/outbox/reclaim exists.

## Not implemented / not claimed

- User identities, tenancy, RBAC, billing accounts, per-user quotas or distributed rate limiting.
- Provider-secret update/delete/rotation, encryption rekey workflow, immutable audit logs, automated retention/deletion/backup scheduling.
- Reliable crash recovery, acknowledged/pending jobs, retries, job heartbeat, dead-letter handling, distributed exactly-once delivery.
- Public report publishing, anonymization, community moderation or public leaderboard. `PublicReport`, `Dataset` and `PricingRecord` schema records alone are not finished workflows; suite `is_public` does not expose an unauthenticated publishing endpoint.
- AI/semantic/factual judging, automated root-cause diagnosis, hidden reasoning collection, significance-tested regressions or general intelligence ranking.
- Representative/validated Persian benchmark corpus; full Persian PDF typography; polished rich report authoring.
- Live-provider certification or a paid-provider end-to-end test suite. No live-provider requests were made in the recorded verification.
- Multi-browser end-to-end/accessibility/security audits, supply-chain certification, TLS provisioning, or production availability guarantees.

Future work should extend the measured core and keep unknowns explicit rather than populate unfinished pages with fabricated data.
