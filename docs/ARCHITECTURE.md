# Architecture

PULSE separates provider transport, recorded benchmark conditions, execution, and evidence-based projections. It is a **single trusted workspace**, not a multi-tenant security boundary.

## Topology

```text
Local development
Browser -> Vite (127.0.0.1:5173) -> /api/v1 proxy -> FastAPI (127.0.0.1:8000)
                                                     | SQLite
                                                     | in-process task -> configured provider

Compose
Browser -> 127.0.0.1:8080 -> Nginx -> /api/v1 -> FastAPI -> PostgreSQL
                                              | Redis queue       ^
                                              v                   |
                                         separate worker ---------+
                                              | configured provider

One-shot Alembic service -> PostgreSQL, before API and worker start
```

The frontend uses relative `/api/v1` by default. Vite and Nginx preserve that prefix, so the browser does not need to know the container API hostname. An optional public `VITE_API_BASE_URL` is compile-time routing configuration, **never a secret**. `vite preview` only previews static assets; it is not the production API proxy.

## Source boundaries

| Path | Responsibility |
| --- | --- |
| `frontend/src/services/api.ts` | Typed JSON requests, readable errors, memory-only workspace token, redirect refusal |
| `frontend/src/components/WorkspaceAccess.tsx` | Token application/removal and clearing confidential query cache |
| `frontend/src/App.tsx` | Core configuration/measurement UI and Local/Pages routing |
| `frontend/src/i18n.tsx`, `locales/fa.json` | Memory-only English/Persian React translation context, messages and document language/direction |
| `frontend/src/components/WelcomeModal.tsx` | Bilingual local creator card; automatic Pages introduction, no remote embeds or profile fetches |
| `backend/app/api/` | Validation, API resources, projections and binary/text exports |
| `backend/app/core/` | Settings, shared-token gate, per-process rate limiting, encryption, structured logging |
| `backend/app/providers/` | Configurable OpenAI-compatible generation, SSE text streaming and catalog transport |
| `backend/app/benchmark/snapshot.py` | Immutable execution snapshot and conditions hash |
| `backend/app/services/experiments.py` | Atomic job claim, bounded provider calls, cancellation, persisted observations |
| `backend/app/services/jobs.py`, `worker.py` | Redis dispatch and separate worker loop |
| `backend/app/evaluation/` | Deterministic reference and JSON checks |
| `backend/app/intelligence/` | DNA, matched comparisons, ranking, descriptive regression checks, arena presentation |
| `backend/app/database/`, `migrations/` | Relational models and frozen versioned migrations |
| `cli/` | Authenticated health/overview/history/model export and YAML suite import |
| `scripts/`, `docker/` | Environment setup, safe adoption/checks, container build/proxy inputs |

## Persistence and reproducibility

Providers hold a Fernet-encrypted API key. Models point to providers and record exact identifiers, explicit prices, capability flags and enabled state. Benchmark suites own user-authored cases. Cases store prompts, references, language, evaluator method and optional criteria.

At experiment creation, PULSE copies case content, model/provider configuration **without keys**, prices, evaluator version (`deterministic-v1`), request parameters, streaming mode and prompt variants into `execution_parameters`. A SHA-256 `conditions_hash` covers cases/evaluator/request/stream/variants; model configuration is recorded separately. Regression comparisons also require identical model snapshots and repetitions. Remote provider defaults, infrastructure and revision changes are outside this hash's guarantees.

Each run belongs to an experiment/case/model/repetition/prompt-variant tuple, enforced by a database uniqueness constraint. It stores output or a sanitized error, timings, provider usage, estimated cost, deterministic score/method and failure categories. `response_metadata` keeps case/model snapshots, provider metadata, JSON validity and condition hash. Failure-classification rows retain evidence and descriptive confidence labels; these labels are not calibrated probabilities.

Stored snapshots are the execution source, but some display labels and API projections still read current model/case relations. Snapshots are application records, not tamper-proof cryptographic audit logs. `datasets`, `pricing_records` and `public_reports` tables do not imply completed catalog, pricing-history or publishing workflows.

## Execution and failure boundaries

1. Validate suite, enabled model IDs, repetitions, variants and the maximum run count.
2. Commit a queued experiment and its snapshot.
3. Dispatch through FastAPI background tasks locally or `RPUSH pulse:experiments` in Redis mode.
4. Worker uses `BLPOP` and atomically updates `queued -> running`. Deliveries for non-queued jobs do not execute again.
5. Within an experiment, cases/models/variants/repetitions run sequentially. Each call has a bounded timeout. Persist each completed observation and failure evidence in a database transaction.
6. Mark `completed`, `completed_with_errors`, `failed`, or `cancelled`. A reference mismatch can have a successful provider-transport status; it does not by itself make the experiment a transport failure.

Cancellation changes state to `cancelling`. Execution checks between calls and polls about every 250 ms during a call, cancelling the local async operation when observed. The provider may already have processed or billed a request. A queued cancellation becomes `cancelled` only if a worker consumes it; a lost queue message can leave it `cancelling`.

### Delivery is not durable exactly-once processing

Redis persistence and the database claim reduce some duplicate-work risks, but **do not implement acknowledged delivery or recovery**:

- A crash between database commit and enqueue can leave a queued row with no message.
- `BLPOP` removes a message before work completes. A worker crash can strand a running job or lose a popped queued job.
- An enqueue connection failure is ambiguous: a push may have reached Redis before the client sees an error. Do not infer billing certainty from an HTTP error or a queue error string.
- There is no outbox, pending/ack list, heartbeat, reclaim timeout, automatic retry, dead-letter queue or resume-from-last-run workflow.
- Killing an in-process local server interrupts its jobs. Graceful shutdown/health checks do not guarantee completion.

Review database state and provider billing before manually repeating an interrupted experiment. Do not simply reset it to `queued`: this may repeat charges or conflict with existing run uniqueness constraints. Use a new, reviewed experiment where needed. Multiple workers can execute distinct experiments, but distributed delivery/recovery behavior has not been runtime-validated here.

## Deployment boundaries

Compose exposes only the Nginx frontend on loopback. PostgreSQL and Redis are on an internal data network with persistent volumes and no published ports. API/worker also have outbound network access to reach configured providers. API and worker use the same encryption key/token and wait for successful migrations. Application containers run non-root with read-only root filesystems and temporary `/tmp` mounts.

Readiness checks prove basic database/Redis connectivity, **not** correct schema version, queue consumption, a worker heartbeat, live-provider compatibility, backup restorability or exactly-once delivery. PostgreSQL credentials in Compose are visible to host/container administrators. The root health endpoint and `/api/v1/health` are deliberately unauthenticated.

See [deployment](DEPLOYMENT.md), [security](SECURITY.md), and [methodology](METHODOLOGY.md) before using this with sensitive prompts or paid credentials.
