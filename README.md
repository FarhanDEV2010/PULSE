# PULSE

**Measure Intelligence. Understand Performance.**

PULSE is an open-source, single-workspace platform for measuring **observable model behavior** under recorded benchmark conditions. It is not a chatbot, does not collect hidden chain-of-thought, and does not infer intelligence from invented scores. Missing evidence stays `null` or unscored.

## What works today

| Capability | REST API / CLI | Browser UI |
| --- | --- | --- |
| Encrypted OpenAI-compatible provider configuration and connection checks | API | Providers |
| Model registration, explicit pricing and capability flags | API; model listing in CLI | Models |
| User-authored benchmark suites | API; YAML import in CLI | Suite creation with one initial case |
| Multi-model experiments, repetitions, immutable condition snapshots | API | Launch and history |
| Request parameters, streaming TTFT, prompt variants, cancellation | API | Not exposed as controls yet |
| Persisted results, latency, usage, deterministic checks, Model DNA | API | Overview, run summaries, DNA |
| Matched response comparisons, cost optimizer, regression thresholds, failure autopsy, adaptive suggestions | API | Distinct evidence-bound guides; no connected analysis client |
| Randomized blind response display, one vote/session, reveal and statistics | API | Distinct protocol guide; no connected arena client |
| JSON/CSV model exports and basic PDF experiment summary | API; JSON/CSV in CLI | No export controls yet |
| Shared workspace-token access | API; environment variable in CLI | Memory-only access form |

The API implementations are not claims of provider compatibility, statistical validity, or finished product scope. See [feature boundaries](docs/FEATURES.md) and [measurement methodology](docs/METHODOLOGY.md).

## Frontend-only GitHub Pages demo

**Published demo:** [farhandev2010.github.io/PULSE/](https://farhandev2010.github.io/PULSE/) — [successful build, deployment and live-browser verification](https://github.com/FarhanDEV2010/PULSE/actions/runs/48324149888).

The Pages target is a **static interface preview**, not a deployed PULSE backend. It displays a permanent backend-not-deployed notice, no real or simulated measurements, no credential forms, and disabled server actions. The API client also refuses requests in this build. Local and Compose builds retain their existing backend-connected behavior.

From `frontend/`:

```sh
npm ci --no-audit --no-fund
npm test
npm run build:pages
npm run check:pages
npm run preview:pages
```

Open the `/PULSE/` path on the preview server. The Pages build ignores `.env` files and does not expose `VITE_*` variables. It makes no external font or API requests. Do not enter workspace tokens or provider keys on a public static site. See [Pages deployment and testing](docs/PAGES.md) and the [pre-publication review](docs/PUBLICATION_AUDIT.md).

## Observatory interface

The frontend uses a shared observatory shell for both build targets: locally bundled Manrope and Vazirmatn variable fonts, layered dark/light palettes, a procedural signal illustration, keyboard navigation search (`Ctrl/Cmd+K`), and responsive page layouts. English and Persian switch in one click, including translated forms, accessible names, bilingual search and native RTL layouts. Decorative motion can be paused from the toolbar and is disabled by the system's reduced-motion setting. The signal sculpture and workflow diagrams are explicitly conceptual, never model performance data. Pages opens with a dismissible bilingual project/maker introduction; Local keeps its direct workspace entry. Language, appearance, motion and introduction visibility stay in memory, not browser storage. Pages has its own honest preview content; the normal workspace keeps its API-connected provider, model, benchmark, history and DNA controls. See [localization and presentation boundaries](docs/LOCALIZATION.md).

## Run locally

Requirements: **Python 3.12+**, **Node.js 22 LTS** and npm. SQLite and in-process execution need no additional services. Commands below start in the repository root. On PowerShell use `npm.cmd` if script execution policy blocks `npm.ps1`.

### Windows / PowerShell

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -e './backend[test]' -e ./cli
# For a NEW workspace, or after reviewing the existing encryption key:
.\.venv\Scripts\python scripts/setup_env.py
cd backend
..\.venv\Scripts\python -m alembic upgrade head
..\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

In a second terminal:

```powershell
cd frontend
npm.cmd ci --no-audit --no-fund
npm.cmd run dev
```

### Linux / macOS

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -e './backend[test]' -e ./cli
.venv/bin/python scripts/setup_env.py
cd backend
../.venv/bin/python -m alembic upgrade head
../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

In another terminal: `cd frontend && npm ci --no-audit --no-fund && npm run dev`.

Open **http://127.0.0.1:5173**. API schema/docs: **http://127.0.0.1:8000/docs**. Select **Workspace access** in the UI and enter `PULSE_ADMIN_TOKEN` from your private `.env`; this is **not** an inference-provider key. The token stays only in tab memory and must be re-entered after a reload.

`setup_env.py` refuses to overwrite an existing `.env`. It preserves an existing environment/local encryption key where unambiguous; `--encryption-key-file PATH` explicitly selects one. Back up that key separately. **Do not generate a replacement key for an existing encrypted database.** If migration says `table ... already exists`, stop: follow the [non-destructive SQLite adoption procedure](docs/DEPLOYMENT.md#existing-unversioned-sqlite-databases), not `stamp head` or database deletion.

Local defaults are `backend/data/pulse.db` and `backend/data/.secret_key` when the API starts from `backend/`. Environment variables override `.env`. Development SQLite still has `create_all` as a convenience, but explicit migrations before first startup avoid unversioned schemas. Production never auto-creates tables.

### First measurement

1. Add a provider with the complete API prefix, e.g. `https://your-gateway.example/v1`, and its API key. Saving the provider does not contact it.
2. Optionally test the connection. This calls the provider's model-list endpoint, **not** a generation-quality test.
3. Register the exact model identifier. Leave prices blank unless verified; input/output prices are USD per million tokens.
4. Create a benchmark suite, or import the illustrative Persian cases using the CLI.
5. Launch a small experiment. This sends prompts to your configured provider and **may incur charges**. Inspect persisted history and DNA afterward.

Only explicit connection/catalog checks and experiment execution contact providers. Tests use mocks; no live-provider verification is implied.

## Docker Compose deployment

Requires Docker Engine/Desktop and a current Compose v2 with `--wait` support. From the repository root, after installing the Python dependencies above:

```sh
python scripts/setup_env.py              # only if .env does not already exist
docker compose config --quiet            # do not print a rendered config containing secrets
docker compose up --build --wait --wait-timeout 180
```

Use the venv's Python if it is not activated. Open **http://127.0.0.1:8080**, unlock with the workspace token, and use `/api/v1` through the same origin. Compose supplies PostgreSQL 16, Redis 7, one-shot migrations, API, worker, and an Nginx-served frontend. PostgreSQL and Redis have persistent volumes; only the frontend binds a host port, on loopback. This does **not** import an existing SQLite workspace.

`docker compose down` stops the deployment while retaining volumes. **Do not use `down --volumes` for a real workspace.** Back up PostgreSQL, `.env`/encryption key and any local SQLite data before upgrades. See [deployment, backup, migration and troubleshooting](docs/DEPLOYMENT.md).

This is a guarded single-workspace deployment, **not public multi-user SaaS**. Remote access requires HTTPS, an authenticated outer boundary and an endpoint/egress policy. The Redis queue has no acknowledged crash recovery; see the documented [execution limitations](docs/ARCHITECTURE.md#execution-and-failure-boundaries).

## CLI

Installed with `pip install -e ./cli`, or run `python cli/pulse_cli.py`. The CLI reads `PULSE_API_URL` and `PULSE_ADMIN_TOKEN` from its **process environment**, not automatically from `.env`. Load only your own trusted configuration without printing secrets. For example, in PowerShell from the root:

```powershell
$env:PULSE_ADMIN_TOKEN = (Get-Content .env | Where-Object { $_ -match '^PULSE_ADMIN_TOKEN=' }) -replace '^PULSE_ADMIN_TOKEN=', ''
# Use port 8080 for Compose, 8000 for direct local API access:
$env:PULSE_API_URL = 'http://127.0.0.1:8080/api/v1'
.\.venv\Scripts\pulse health
.\.venv\Scripts\pulse overview
.\.venv\Scripts\pulse dataset datasets/Persian/starter.yaml --name 'Persian illustrative starter'
.\.venv\Scripts\pulse models --export 1 --format csv
```

Use `--api URL` or `--token-env VARIABLE_NAME` **before** the subcommand to override routing or select a token environment variable. Never put the token in a command-line argument, URL, repository, or `VITE_*` variable. The CLI refuses redirects to avoid forwarding the workspace token elsewhere. On older PowerShell, stdout redirection may change UTF-8 CSV encoding; handle evidence files with an explicit UTF-8 encoding.

## Verification

From the repository root with the venv active (or substitute its Python path):

```sh
cd backend
python -m pytest -q
cd ..
python scripts/check_migrations.py
python scripts/validate_deployment.py
python -m pip wheel --no-deps --wheel-dir artifacts/wheels ./backend ./cli
cd frontend
npm test
npm run build
```

- Backend tests forbid unmocked provider HTTP. CLI redirect tests use a loopback-only server.
- Frontend tests exercise API routing/errors, memory-only workspace access/cache clearing, and honest empty/error surfaces in jsdom; they are not full browser end-to-end tests.
- Migration checks use a **disposable temporary SQLite database**, including upgrade/check/downgrade/re-upgrade and authenticated production-mode API startup. The PostgreSQL option is destructive and **only** for a disposable test database; never point it at your workspace.
- Static deployment checks do not build or start containers. CI includes Python 3.12/3.13, frontend, PostgreSQL migrations and container startup jobs, but their presence is not a claim that a remote run passed.

The exact local verification record and unavailable runtime checks are in [VERIFICATION.md](docs/VERIFICATION.md).

## Documentation and boundaries

- [Architecture and execution](docs/ARCHITECTURE.md)
- [Deployment, safe migration and backups](docs/DEPLOYMENT.md)
- [Security model](docs/SECURITY.md)
- [Measurement methodology](docs/METHODOLOGY.md)
- [Implemented features vs. limitations](docs/FEATURES.md)

Not implemented: user accounts/tenancy/RBAC, provider-key rotation/deletion APIs, distributed quotas, acknowledged job retry/recovery, automated retention/audit logs, community/public report publishing, semantic/AI judging, or production Persian PDF layout. The six Persian starter cases are illustrative, not a validated benchmark dataset. Descriptive regression thresholds are not statistical significance tests.

## License

MIT; see [LICENSE](LICENSE).
