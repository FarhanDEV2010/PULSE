# Deployment and operations

## Modes and configuration

Run Python application/migration commands from `backend/`; relative SQLite/data paths otherwise point to a different directory. Python reads the repository `.env` and process environment (environment wins). Compose loads root `.env` for interpolation but passes **only explicit server variables**, overriding local database/execution defaults with production PostgreSQL/Redis.

| Setting | Default / meaning |
| --- | --- |
| `PULSE_ENVIRONMENT` | `development`; `production` requires encryption key and workspace token and disables `create_all` |
| `PULSE_DATABASE_URL` | `sqlite:///./data/pulse.db`; PostgreSQL uses `postgresql+psycopg://...` |
| `PULSE_DATA_DIR` | `./data`; fallback development key file location, **not** a database URL override |
| `PULSE_ENCRYPTION_KEY` | Fernet key; mandatory in production; keep constant for existing encrypted records |
| `PULSE_ADMIN_TOKEN` | Shared workspace token; mandatory in production; `X-Pulse-Admin-Token` header |
| `PULSE_CORS_ORIGINS` | Comma-separated explicit origins; no wildcard; match any separate frontend origin |
| `PULSE_JOB_BACKEND` | `in_process` locally, `redis` in Compose |
| `PULSE_REDIS_URL` | `redis://localhost:6379/0` locally; Compose uses internal `redis` host |
| `PULSE_REQUEST_TIMEOUT_SECONDS` | 60, bounded to 600; generation budget per call |
| `PULSE_MAX_EXPERIMENT_RUNS` | 500; cases including variants × models × repetitions |
| `PULSE_RATE_LIMIT_PER_MINUTE` | 120; per-process/IP, not global or per-user |
| `PULSE_HTTP_PORT` | Compose frontend host port, 8080; binding remains `127.0.0.1` |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Compose database initialization settings; generated password is hex to avoid URL ambiguity |
| `PULSE_API_URL` | CLI-only API base URL; defaults to direct local port 8000 |
| `VITE_API_BASE_URL` | Optional **public build-time** frontend API base; `/api/v1` by default |

`PULSE_CORS_ORIGINS` in `.env.example` includes the local frontend/Compose origins. If no `.env` is used, the application default only includes `http://localhost:5173`. Same-origin proxy requests do not require a CORS grant. Do not supply provider/workspace secrets through Vite variables.

## Do I need Docker, PostgreSQL or Redis?

Not for the normal Local workflow: SQLite stores records and FastAPI runs background experiments in the API process. The current Compose topology instead needs PostgreSQL as its record store and Redis to pass experiment IDs to a separate worker; Docker packages and connects those services. Redis is not a result database or a response cache here, and its current queue is not an acknowledged/recoverable job system.

Local feature tests do **not** certify container startup, PostgreSQL migrations/transactions or real Redis/worker behavior. Keep those as distinct disposable runtime checks rather than deleting the deployment option or claiming all configurations are covered. See the [manual review checklist and component comparison](MANUAL_TESTING.md#why-docker-postgresql-and-redis-exist).

## Secret initialization without losing existing keys

From the root, use the venv's Python:

```sh
python scripts/setup_env.py
```

This creates `.env` exclusively (never overwrites it), generates a workspace token and database password, and uses a valid existing `PULSE_ENCRYPTION_KEY`/local `.secret_key` where unambiguous. If several distinct keys are found, it refuses rather than guessing. Explicit reuse:

```sh
python scripts/setup_env.py --encryption-key-file backend/data/.secret_key
```

For a custom data location or an existing key held elsewhere, supply the correct key file or provision the environment from your secret store. Never replace an existing encryption key with a newly generated one: the encrypted provider records will become unreadable. `.env` does not migrate encrypted data, and Compose does not automatically import local SQLite. Files are created with owner-only POSIX mode where supported; set appropriate Windows ACLs yourself. No keys/tokens are printed by the script.

## New local SQLite workspace

Install the backend/CLI, initialize `.env`, and **before starting the API**:

```sh
cd backend
python -m alembic upgrade head
python -m alembic current
python -m alembic check
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

For development add `--reload`. Production should not use reload or development's automatic schema creation. Start Vite separately using the README instructions. `npm run preview` is only a static preview, not the supported API deployment topology.

## Existing unversioned SQLite databases

Earlier local starts used SQLAlchemy `create_all`. An older Alembic SQLite transaction issue could also leave populated tables with an empty revision table. Running `upgrade head` then fails with `table ... already exists`. **Do not delete the database, edit old migrations, or blindly stamp head.**

The helper below recognizes only exact reviewed SQLite schemas at `c35307179f01`, `8424aef12301`, or `b62d86c4e902`. It:

1. Opens the source read-only and uses SQLite backup into temporary staging.
2. Checks integrity, foreign keys, column types/nullability/defaults/primary keys, indexes, foreign keys, checks and table options against databases created by frozen migrations.
3. Refuses unknown tables/schema differences, views/triggers, unsupported indexes, or a recorded revision inconsistent with the schema.
4. Stamps **only the verified staging copy**, then upgrades it, checks Alembic metadata parity, confirms the persisted head revision, and verifies row counts/content digests. New tables must be empty; every original row must be preserved.
5. Creates a **new** output file exclusively; it never modifies/replaces the source and never overwrites output files. Prompts, responses and credentials are not printed.

### Procedure

- Stop API and worker. Preserve the original database and its `.secret_key` or deployed Fernet key, plus `.env`, in a private backup. Do not copy a live SQLite DB without its WAL state; use SQLite's backup API while quiesced.
- From the repository root:

```sh
python scripts/adopt_sqlite.py --source backend/data/pulse.db --output backend/data/pulse-adopted.db
```

- If it refuses, keep using the untouched source and arrange a manual schema/data review. Do not work around the guard with `stamp head`.
- For a successful copy, keep the **same encryption key**. Change `PULSE_DATABASE_URL` to `sqlite:///./data/pulse-adopted.db` for commands run from `backend/` (or use an absolute SQLite URL).
- Run `alembic current` and `alembic check` against the **copy**, then test API access, provider configuration listings, stored experiment evidence, and an approved credential-decryption/connection check. A connection test makes an external provider call; do not perform it without approval.
- Keep the original and key until the new copy and backups are accepted. If output creation is interrupted, a partial output may remain; it will not be overwritten on retry. Inspect it privately or choose a different new output path.

The helper is SQLite-only, not a SQLite-to-PostgreSQL conversion. For a data-bearing move to PostgreSQL, plan and validate an explicit ETL (IDs, JSON, relationships, timestamps, snapshots, ciphertext and key). No automated cross-database import is provided.

## Compose startup and upgrade

```sh
docker compose config --quiet
docker compose up --build --wait --wait-timeout 180
docker compose ps
```

Use recent Docker/Compose v2. The migration service runs once before API/worker startup. The browser uses `http://127.0.0.1:8080`; enter the token through Workspace access. Use `PULSE_API_URL=http://127.0.0.1:8080/api/v1` for the CLI. Only the frontend is exposed on loopback. Bind a separate reviewed TLS/access gateway for remote use rather than changing this to a public HTTP port.

Before an upgrade, quiesce traffic, stop application work, back up and test restoration. For controlled upgrades with downtime:

```sh
docker compose stop frontend backend worker
docker compose build backend frontend
docker compose run --rm migrate
docker compose up -d --wait --wait-timeout 180
```

This is not a zero-downtime/rolling-migration scheme. Review migrations and release compatibility before application rollback; do not assume an older image can use a newer schema. Downgrading `b62d86c4e902` shortens descriptive confidence labels to fit the old 20-character PostgreSQL field. Destructive migration round trips belong only on disposable databases.

`docker compose down` retains volumes. **`docker compose down --volumes` destroys database and queue volumes.** Never use the CI cleanup command on real data. Changing `POSTGRES_PASSWORD` in `.env` does not rotate an already-initialized database user; coordinate an actual database credential change.

### Backups

- PostgreSQL: produce private logical dumps (e.g. `pg_dump -Fc`) and restore them into an isolated test database. Avoid binary `>` redirection in Windows PowerShell 5; create the dump inside the container, then copy the file. Example on a stopped/quiesced application:

```sh
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/pulse.dump'
docker compose cp postgres:/tmp/pulse.dump backups/pulse.dump
docker compose exec -T postgres rm /tmp/pulse.dump
```

Create `backups/` first, restrict permissions and move the dump into protected backup storage. Dumps contain prompts/responses and encrypted provider credentials. Test `pg_restore` against a **separate** database before relying on them. These container commands have not been executed in the current Docker-less environment.

- Encryption key: keep a separate access-controlled backup; database-only backups cannot decrypt provider keys. Never paste a key/dump into issues or logs.
- Redis AOF: persists queue data but is not a job audit/recovery log; restoring it can replay/stale-reference messages. Restore with a reviewed database/queue recovery plan.
- Retention, automatic backups, point-in-time recovery and automated restore tests are operator responsibilities, not built-in features.

## Health and diagnostics

- `/health` checks API database connectivity; `/api/v1/health` adds the configured job backend. They are unauthenticated.
- Nginx frontend health proxies to the API. Worker health only checks Redis/DB dependencies, **not** a worker heartbeat or queue progress.
- `docker compose logs --tail 100 backend worker migrate frontend` can help diagnose failures. Inspect logs privately; do not post configuration/environment or raw database errors publicly.
- A missing token yields 401. Enter Workspace access, or set the CLI token environment variable. The CLI does not load `.env` itself. Reloading the browser intentionally clears access.
- A 429 is per-process rate limiting; wait or review the quota. Behind Nginx, requests may share a proxy/client bucket, so this is not a per-human limit.
- Provider 404/405/501 on model listing means manual model registration may still work. Successful catalog access is not proof generation works.
- A job stuck `queued`/`running`/`cancelling` after a crash requires manual review, including provider charges. There is no automatic retry/reclaim; see [architecture](ARCHITECTURE.md#execution-and-failure-boundaries).
- `alembic check` detects metadata drift, not data validity or provider availability. A healthy API does not replace a migration/version check.

### Provider generation errors

A successful **Test connection** verifies only `GET {base_url}/models`. It does not test chat generation, confirm model access, or certify an advertised model's identity. Saving a provider/model does not contact it. Use the complete API prefix and exact configured model identifier.

For a generation HTTP error, PULSE keeps the status and, when present, only fixed allowlisted `type`, `code` and `param` tokens from a bounded JSON error object. For example, `Provider returned HTTP 400 [type=upstream_error]` records an observed gateway rejection, **not** a confirmed parameter or credential problem. Raw messages/bodies/headers are never copied into the diagnostic: they may echo keys or prompts. Older stored runs keep their earlier generic error; missing historical details cannot be recovered by this change.

If catalog access works but generation fails:

1. Inspect the stored status and safe tokens privately; check the gateway's documentation or own request logs. Do not paste credentials, prompts or raw bodies into issues.
2. In the launch form, choose **Response mode → Streaming (SSE)** if the gateway requires SSE. Standard remains the default for other providers. PULSE records `stream` in the immutable snapshot and **does not automatically retry**, switch modes, or reuse a failed experiment.
3. For an operator-approved diagnostic, use a non-private short prompt, one model, one repetition and a small optional output-token limit. It is sent as `max_tokens`; some models require other APIs/parameters and are not made compatible by this control. Even a failed/short request may be billed; this is not a guaranteed monetary cap.
4. Inspect the **new** experiment's stored outcome. In streaming mode the worker collects text and measures time to first text; token usage and estimated cost remain unknown, not zero. There is no browser live-token display.

A local approved comparison observed standard-mode rejection and streaming success on one configured gateway; see the [scoped evidence](VERIFICATION.md#operator-approved-local-provider-diagnostic). This does not establish that every HTTP 400 needs streaming, or reveal why that gateway's upstream rejected non-streaming requests.

## Verification commands

`python scripts/check_migrations.py` uses temporary SQLite. `--database-url-env NAME` instead uses the URL in that process variable and **downgrades to base (destructive)**; it must name a disposable test database only. Static guardrails are `python scripts/validate_deployment.py`. The CI configuration includes PostgreSQL/container smoke jobs; local/remote execution evidence is recorded separately in [VERIFICATION.md](VERIFICATION.md).
