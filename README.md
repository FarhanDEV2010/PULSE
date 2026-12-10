<div align="center">

<img src="docs/assets/pulse-mark.svg" width="88" height="88" alt="PULSE signal mark" />

# PULSE

### Measure Intelligence. Understand Performance.

An independent, open-source observatory for **observable model behavior**.<br />
Ask better questions. Record the conditions. Keep the evidence in view.

[**Explore the interface →**](https://farhandev2010.github.io/PULSE/) · [Run locally](#run-locally) · [Documentation](#documentation-and-boundaries) · [Contribute](CONTRIBUTING.md)

**English / فارسی · Native RTL · Dark & light · FastAPI + React · MIT**

</div>

![PULSE's dark observatory interface, with a conceptual signal sculpture, readable navigation and unmeasured metric cards.](docs/assets/overview-dark.png)

<p align="center"><em>A real interface, not a fabricated dashboard. This image is the static Pages preview; dashes are intentional, and the signal sculpture is conceptual.</em></p>

> **Two editions, one clear boundary.** [GitHub Pages](https://farhandev2010.github.io/PULSE/) is a frontend-only interface tour: no backend, provider calls, credential forms, visitor storage or invented measurements. **Local / Compose** connects to your own backend and persists your real workspace. The gallery captures the reviewed static interface; [release-specific deployment evidence](docs/VERIFICATION.md#connected-tools-access-recovery-and-readability-publication) identifies what was published.

## Why PULSE?

A leaderboard cannot tell you how a model behaves under *your* conditions. PULSE keeps the question, model identity, execution settings and outcome together—so you can inspect evidence instead of trusting an unexplained number.

| Record deliberately | Look closer | Keep uncertainty visible |
| --- | --- | --- |
| Bring an OpenAI-compatible endpoint, exact model identifiers and your own benchmark cases. | Inspect persisted runs, matched response differences, blind preferences, failure evidence and condition-matched history. | Missing references stay unscored. Unverified cost stays unknown. Descriptive findings are not universal rankings. |

PULSE is a **single-workspace tool for trusted operators**, not a chatbot or public multi-user SaaS. It does not collect hidden chain-of-thought or manufacture intelligence scores. See the [methodology](docs/METHODOLOGY.md) and [security boundary](docs/SECURITY.md).

## A closer look

<table>
  <tr>
    <td width="50%"><img src="docs/assets/dna-light.png" alt="Light-theme Model DNA preview, with an abstract signature and accessible measurement-dimension tabs." /><br /><strong>Light, with room to breathe</strong><br />Warm neutral surfaces, clear hierarchy and an explicitly conceptual Model DNA illustration.</td>
    <td width="50%"><img src="docs/assets/overview-fa-light.png" alt="Persian PULSE overview with native right-to-left layout and locally bundled Persian typography." /><br /><strong>فارسی، نه فقط ترجمه</strong><br />Native RTL, local Vazirmatn fonts and bilingual controls. Authored prompts and responses stay untouched.</td>
  </tr>
  <tr>
    <td><img src="docs/assets/response-diff-guide.png" alt="Static Response Diff methodology guide showing empty evidence panes, not model-generated responses." /><br /><strong>Evidence before interpretation</strong><br />Pages explains the comparison method; Local connects the workbench to stored responses.</td>
    <td><img src="docs/assets/welcome.png" alt="Dismissible PULSE and maker introduction with optional GitHub star and X follow links." /><br /><strong>Independent. Open. Welcoming.</strong><br />Optional support invitations, keyboard-visible focus and motion you can pause. No follow gate.</td>
  </tr>
</table>

<details>
<summary><strong>See the mobile Persian layout</strong></summary>
<br />
<img src="docs/assets/mobile-fa.png" width="320" alt="390-pixel-wide Persian PULSE overview in light theme, with responsive toolbar and RTL hero." />
</details>

All six images are actual, unseeded **static-preview captures at 2× resolution**—not mockups, provider results or screenshots of a private workspace. No names, prompts, credentials or benchmark observations from the operator's database are included. [Capture provenance and reproduction](docs/assets/README.md).

## What works today

| Capability | REST API / CLI | Browser UI |
| --- | --- | --- |
| Encrypted OpenAI-compatible provider configuration and connection checks | API | Providers |
| Model registration, explicit pricing and capability flags | API; model listing in CLI | Models |
| User-authored benchmark suites | API; YAML import in CLI | Suite creation with one initial case |
| Multi-model experiments, repetitions, immutable condition snapshots | API | Launch and history |
| Request parameters, streaming TTFT, prompt variants, cancellation | API | Response mode and optional `max_tokens`; other settings and cancellation API-only |
| Persisted results, latency, usage, deterministic checks, Model DNA | API | Overview, run summaries, DNA |
| Matched response comparisons, cost optimizer, regression thresholds, failure autopsy, adaptive suggestions | API | Connected Local tools using stored evidence; no inference launched |
| Randomized blind response display, one vote/session, reveal and statistics | API | Local server-selected pairs, saved review sessions and vote/reveal |
| Persian-language case metadata and stored outcomes | API / CLI suites and experiment detail | Local Persian suites/outcomes; no validated-corpus claim |
| JSON/CSV model exports and basic PDF experiment summary | API; JSON/CSV in CLI | No export controls yet |
| Shared workspace-token access | API; environment variable in CLI | Memory-only access form |

The API implementations are not claims of provider compatibility, statistical validity, or finished product scope. See [feature boundaries](docs/FEATURES.md) and [measurement methodology](docs/METHODOLOGY.md).

## Frontend-only GitHub Pages demo

**Published demo:** [farhandev2010.github.io/PULSE/](https://farhandev2010.github.io/PULSE/) — [successful build, deployment and 13-test live-browser verification](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846174) at release source **`44956a8`**.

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

Open **http://127.0.0.1:5173**. API schema/docs: **http://127.0.0.1:8000/docs**. If the server requires access, choose **Enter workspace token** on the unlock screen (or **Workspace access** in the toolbar) and enter `PULSE_ADMIN_TOKEN` from your private `.env`; this is **not** an inference-provider key. A rejected token gets its own message instead of a generic load failure. The token stays only in tab memory and must be re-entered after a reload; applying access never replays a failed experiment or provider action.

`setup_env.py` refuses to overwrite an existing `.env`. It preserves an existing environment/local encryption key where unambiguous; `--encryption-key-file PATH` explicitly selects one. Back up that key separately. **Do not generate a replacement key for an existing encrypted database.** If migration says `table ... already exists`, stop: follow the [non-destructive SQLite adoption procedure](docs/DEPLOYMENT.md#existing-unversioned-sqlite-databases), not `stamp head` or database deletion.

Local defaults are `backend/data/pulse.db` and `backend/data/.secret_key` when the API starts from `backend/`. Environment variables override `.env`. Development SQLite still has `create_all` as a convenience, but explicit migrations before first startup avoid unversioned schemas. Production never auto-creates tables.

### First measurement

1. Add a provider with the complete API prefix, e.g. `https://your-gateway.example/v1`, and its API key. Saving the provider does not contact it.
2. Optionally test the connection. This calls the provider's model-list endpoint, **not** a generation-quality test.
3. Register the exact model identifier. Leave prices blank unless verified; input/output prices are USD per million tokens.
4. Create a benchmark suite, or import the illustrative Persian cases using the CLI.
5. Launch a small experiment. Select **Response mode** explicitly: standard is the unchanged default; choose **Streaming (SSE)** if your gateway requires it. Optionally set **Maximum output tokens**, sent as `max_tokens` (provider compatibility varies). This sends prompts to your configured provider and **may incur charges**. Inspect persisted history and DNA afterward.

Only explicit connection/catalog checks and experiment execution contact providers. PULSE never automatically retries a failed request with a different mode. Streaming collects text in the worker and measures time to first text; it is not a live-token browser display, and this adapter leaves streaming token usage and estimated cost unknown. Tests use mocks; no live-provider certification is implied. For generation errors, see [provider diagnostics](docs/DEPLOYMENT.md#provider-generation-errors).

### Inspect saved evidence without new model requests

In **Intelligence surfaces**, the Local workspace connects Response Diff, Blind Arena, AI Autopsy, Cost Optimizer, Regression Monitor and Persian Benchmark to persisted records. Select a finished experiment; comparisons require the same case, prompt variant and repetition. Arena selects successful matched responses server-side, withholds model fields until a single recorded vote, and can reopen saved sessions. Starting/voting writes only the local review record, not a provider request. This is presentation-level blinding, not evaluator isolation.

The optimizer requires a complete recorded matrix for every experiment model; unknown cost is not free, and its mean-USD/run budget is a filter, not a spend cap. Regression is an explicit one-time history read with descriptive thresholds, not monitoring or a significance test. Follow-up suggestions never execute automatically. Evidence queries do not poll, automatically retry, or refetch on focus/reconnect/mount; refresh/reload and analysis submissions are explicit. Empty or incompatible evidence remains visible instead of producing a result. Community publication is unavailable. Pages retains methodology-only guides and cannot access this workspace.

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
- Frontend unit tests exercise API routing/errors, memory-only workspace access/cache clearing, connected stored-evidence tools and honest empty/error surfaces in jsdom. The separate `npm run test:e2e:local` suite runs Chrome/Chromium with intercepted test-only API fixtures; it cannot certify a provider or a real backend.
- Migration checks use a **disposable temporary SQLite database**, including upgrade/check/downgrade/re-upgrade and authenticated production-mode API startup. The PostgreSQL option is destructive and **only** for a disposable test database; never point it at your workspace.
- Static deployment checks do not build or start containers. All five jobs in the [release CI run](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846011) passed at `44956a8`, including both Python versions, PostgreSQL migrations, container startup and all 7 Local browser tests. The separate [Pages workflow](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846174) passed build/deploy and all 13 public-site browser tests. [Exact results and earlier failures](docs/VERIFICATION.md#verified-publication-after-ci-corrections) remain recorded separately.

The exact local and release-specific remote results are in [VERIFICATION.md](docs/VERIFICATION.md); the [coverage inventory](docs/TEST_COVERAGE.md) maps every implemented surface to its checks. The current local record is **96 backend tests**, **80 frontend unit tests**, **7 Local browser tests** and **13 Pages browser tests**. Local/mocked checks are not provider certification; actual static publication is established separately by the Pages workflow and public artifact checks.

## Documentation and boundaries

- [Manual review checklist and optional Docker / PostgreSQL / Redis roles](docs/MANUAL_TESTING.md)
- [Architecture and execution](docs/ARCHITECTURE.md)
- [Deployment, safe migration and backups](docs/DEPLOYMENT.md)
- [Security model](docs/SECURITY.md)
- [Measurement methodology](docs/METHODOLOGY.md)
- [Implemented features vs. limitations](docs/FEATURES.md)
- [English / Persian, presentation and accessibility](docs/LOCALIZATION.md)
- [Verification record and limitations](docs/VERIFICATION.md) · [Capability coverage inventory](docs/TEST_COVERAGE.md)
- [Safe screenshot provenance](docs/assets/README.md) · [Contributing](CONTRIBUTING.md)

Not implemented: user accounts/tenancy/RBAC, provider-key rotation/deletion APIs, distributed quotas, acknowledged job retry/recovery, automated retention/audit logs, community/public report publishing, semantic/AI judging, or production Persian PDF layout. The six Persian starter cases are illustrative, not a validated benchmark dataset. Descriptive regression thresholds are not statistical significance tests.

## People and collaboration

| [Farhan · @FarhanDEV2010](https://github.com/FarhanDEV2010) | [Claude · Anthropic](https://www.anthropic.com/claude) |
| --- | --- |
| **Creator & maintainer.** Project direction, product decisions and ownership of PULSE. | **AI development collaborator.** Assistance with implementation, design iteration, documentation and verification through Claude Code. |

Built through collaboration, with roles stated openly. Claude is an AI assistant, not a human maintainer or a separate GitHub contributor account. GitHub's automatic **Contributors** graph derives from attributed commits; this credit does not fabricate commits, accounts or contributions.

### Help shape the next signal

A thoughtful issue, a reproducible bug or a focused pull request is useful. If the project helps you, you can [star PULSE](https://github.com/FarhanDEV2010/PULSE) or [follow the build on X](https://x.com/Farhan_8947)—entirely optional. See the [contribution guide](CONTRIBUTING.md) before sharing workspace evidence.

## License

MIT; see [LICENSE](LICENSE).
