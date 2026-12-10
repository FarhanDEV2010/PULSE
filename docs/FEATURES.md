# Feature coverage and remaining work

This inventory distinguishes implemented API behavior from browser availability. Placeholder navigation is not a finished feature. API documentation is available at `/docs`; all paths below are relative to `/api/v1` unless stated otherwise. Protected requests need `X-Pulse-Admin-Token` when a workspace token is configured.

## Implemented core

| Area | Entry points | Browser / CLI boundary |
| --- | --- | --- |
| Health | `GET /health` (API-prefixed or root), `GET /overview` | Overview, CLI `health`/`overview`; overview alert list remains empty |
| Providers | `GET/POST /providers`, `POST /providers/{id}/test`, `POST /providers/{id}/models/refresh` | Add/list/test in UI; refresh returns identifiers, does not register them automatically |
| Models | `GET/POST /models`, `GET /models/{id}/dna` | Registry and DNA UI, CLI list; capabilities/prices must be explicitly supplied |
| Suites | `GET/POST /benchmarks`, `GET /benchmarks/{id}` | UI creates a suite with one initial case and explicit English/Persian language metadata (default English); API/CLI accept multi-case/language-rich content |
| Experiments | `POST /experiments`, `GET /experiments`, `GET /experiments/{id}`, `POST /experiments/{id}/cancel` | UI launch/repetitions/response mode/optional output-token limit/history/latency-status summary; CLI list/detail; cancellation API-only |
| Conditions | `request_parameters`, `stream`, `prompt_variations` in experiment creation | UI selects standard or streaming and optional bounded `max_tokens`; `temperature`, `top_p`, `seed` and prompt variations remain API-only |
| Exports | `GET /models/{id}/export?format=json\|csv`, `GET /experiments/{id}/report.pdf` | CLI JSON/CSV; no UI download controls; PDF is a minimal summary |
| Access | Shared token gate and process-local rate limiter | UI Workspace access/Settings; CLI token environment variable |

OpenAI, DeepSeek and generic OpenAI-compatible adapters share configurable chat-completions/catalog transport. No hardcoded model catalog, inference prefix or pricing is assumed. A model-list connection test is not generation verification. Response mode is an explicit recorded choice; there is no automatic mode-changing retry. Streaming collects SSE text internally in the worker and measures time to first text; there is no browser live-token stream, and token usage/cost remain unknown in the streaming adapter. HTTP diagnostics expose only allowlisted error type/code/parameter literals, never arbitrary upstream messages. Provider adapter interfaces are extensibility points, not support for arbitrary non-compatible protocols.

## Connected Local intelligence and analysis APIs

The normal Local/Compose browser uses saved workspace evidence for these tools. Opening a tool never launches inference. Queries have no polling, automatic retry, or focus/reconnect/mount refetch; explicit refresh/reload controls remain available. Authored prompts and outputs are displayed as text, unchanged by the interface language. Pages remains separate and mounts only methodology guides.

| API | Actual behavior and Local browser |
| --- | --- |
| `POST /comparisons` | Response Diff: select a finished experiment and distinct models; match case, prompt variant and repetition; literal/lexical/JSON differences and reference scores, not semantic judging |
| `POST /optimizer?experiment_id=...` | Cost Optimizer: explicit category, quality floor, mean-USD/run budget and finite non-negative weights (at least one positive); complete matrix for all experiment models; changed filters clear the previous ranking; unknown cost is not zero |
| `GET /regressions?minimum_samples=3` | Regression Monitor: explicit one-time read of compatible snapshot history and fixed descriptive thresholds; no background monitor, notifications or significance test |
| `GET /runs/{id}/autopsy` | AI Autopsy: select a stored run; snapshot prompt/output and deterministic failure evidence, explicitly unverified possible explanations |
| `GET /experiments/{id}/adaptive-suggestions` | Recommendation-only follow-up in Autopsy; never creates cases or runs automatically |
| `GET /arena/experiments`, `POST /arena/sessions/start` | Blind Arena: a reduced experiment list without model snapshots; server-selected successful matched pair, random A/B order, model fields withheld before a vote |
| `POST /arena/sessions` | API-only alternative with two explicitly selected matched run IDs; not used by the blind browser flow |
| `GET /arena/experiments/{id}/sessions`, `GET /arena/sessions/{id}`, `POST /arena/sessions/{id}/vote` | Open saved reviews and single-vote/reveal workflow; `skip` records no preference; this is presentation-level blinding, not evaluator isolation |
| `GET /arena/experiments/{id}/statistics` | Recorded session totals in UI are randomized display-position votes, not model rankings; API additionally exposes run-pair preferences and self-reported confidence mean |
| `GET /benchmarks`, `GET /experiments/{id}` | Persian Benchmark: suites declaring Persian case metadata and stored outcomes selected by immutable experiment metadata; no representative-corpus or universal language score |

Community remains a publication-boundary guide with publishing unavailable in both targets. **Settings is implemented only as a workspace access form.** The normal experiment-history dialog still displays run summaries, not a full evidence editor; the connected tools expose selected stored outputs, while detail API/CLI remain available for complete snapshots.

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
- Live-provider certification or a paid-provider end-to-end test suite. An operator-approved short local gateway diagnostic is recorded separately in [verification](VERIFICATION.md#operator-approved-local-provider-diagnostic); it is not general compatibility, billing or model-identity certification.
- Multi-browser end-to-end/accessibility/security audits, supply-chain certification, TLS provisioning, or production availability guarantees.

Future work should extend the measured core and keep unknowns explicit rather than populate unfinished pages with fabricated data.
