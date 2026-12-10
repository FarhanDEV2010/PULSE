# Verification record

This file records checks actually run in the current development environment. A passing local check is not a claim of a production deployment, live-provider certification, security audit, or remote CI success.

## Passed locally

Commands were run from the repository root unless a working directory is shown. The Python environment was the repository `.venv` and the frontend used the installed lockfile dependencies.

| Check | Result | What it proves |
| --- | --- | --- |
| `cd backend; python -m pytest -q` | **48 passed, 1 Starlette/httpx deprecation warning** | Backend API, provider/evaluation/intelligence, CLI transport, deployment-helper and migration-safety tests; provider HTTP is mocked |
| `cd frontend; npm test` | **7 files, 52 tests passed** | API routing/error/auth handling, memory-only access/cache clearing, English/Persian presentation and Local authored-data preservation, static-preview/Intelligence jsdom suites and build configuration |
| `cd frontend; npm run build` | **passed** | TypeScript build and Vite production bundle; no empty manual-chunk warning in the latest build |
| `cd frontend; npm run build:pages; npm run check:pages` | **passed** | Explicit static demo build, `/PULSE/` asset references, expected artifact files and no high-confidence credential patterns |
| `cd frontend; npm run test:e2e` (installed Chrome) | **12 passed** | All destinations in English/Persian, seven distinct Intelligence guides, bilingual introduction/links, no-backend boundary, RTL keyboard/focus, both-theme axe checks, 320–1440 px reflow, continuous pulse and light DNA |
| `python scripts/check_migrations.py` | **passed** | Disposable SQLite upgrade/current/check/downgrade/base/re-upgrade/check plus production-mode token-gate, failure-evidence and API startup smoke |
| `python scripts/validate_deployment.py` | **passed** | Static Compose, secret-boundary, migration-order, healthcheck, Nginx proxy and CI-file assertions |
| `python -m pip wheel --no-deps --wheel-dir <temporary> ./backend ./cli` | **passed** | Isolated PEP 517 wheel build for both Python packages |
| `python cli/pulse_cli.py --help` | **passed** | CLI argument parser and entry module load |
| `python scripts/adopt_sqlite.py --source backend/data/pulse.db --output <new temporary file>` | **passed** | Existing developer SQLite schema recognized as reviewed revision `8424aef12301`, copied/upgraded into a new file; original source hash remained unchanged |
| Documentation-link scan | **passed** | Local Markdown links resolve to files in this checkout |

The backend test command reports the existing FastAPI/Starlette compatibility warning about `httpx`; it is not a product test failure. The test suite does not make paid or live-provider requests.

## Checks not available here

The local host has no `docker`, `psql`, `postgres`, or `redis-server` executable. Therefore these were **not** run locally:

- `docker compose config --quiet` with the local Docker CLI;
- backend/frontend image builds;
- Compose startup/readiness and Nginx proxy smoke;
- PostgreSQL 16 migration round trip against a real PostgreSQL server;
- Redis 7 worker startup, queue behavior, persistence or crash behavior;
- actual provider connection/generation, billing, network TLS or remote deployment.

The CI workflow at commit `756dae7` did run remotely: [run 48300588956](https://github.com/FarhanDEV2010/PULSE/actions/runs/48300588956) completed successfully for both Python versions, frontend, PostgreSQL migrations and disposable Compose/proxy smoke. This is remote CI evidence, not a local Docker result or a production backend deployment. It does not certify Redis crash recovery or live providers.

## Static Pages preview preparation

The Pages target adds an explicit no-backend build under `/PULSE/`; see [PAGES.md](PAGES.md). Local validation includes unit tests, both build targets, artifact checks and a real Chrome/Playwright navigation/reload/mobile/no-API smoke. Publication requires separate confirmation from the real Pages deployment, not these preparation checks. The [pre-publication credential review](PUBLICATION_AUDIT.md) records scope and limitations.

## Actual publication and remote verification

Frontend commit **`44eaaf56eb10765c20827bfb8a60dacc4728287a`** was pushed to the public repository and verified:

| Remote or public check | Observed result |
| --- | --- |
| [Pages run 48324149888](https://github.com/FarhanDEV2010/PULSE/actions/runs/48324149888) | **build, deploy, verify: all successful** |
| [CI run 48324149768](https://github.com/FarhanDEV2010/PULSE/actions/runs/48324149768) | **all five jobs successful**: Python 3.12/3.13, frontend, containers, real PostgreSQL migrations |
| GitHub Pages settings and deployment API | **source `workflow`, HTTPS enforced, deployment `success`** |
| [Public demo](https://farhandev2010.github.io/PULSE/) and three CSS/JS assets without authentication | **HTTP 200**; all fetched asset hashes match the locally verified Pages build |
| Chrome/Playwright against that public URL from the development host | **1 passed**, including navigation/reload/mobile, disabled server actions, no credential forms, no browser storage writes, no external/API requests, failed requests/responses or page errors |
| New Actions logs and actual uploaded Pages artifact | **97 log files / 7,209 lines** and **4 static artifact files** scanned with redacted Gitleaks and known-credential exact comparisons; **no findings** |
| Post-commit complete Git-history scan | **3 commits scanned, no findings** |
| Original local databases and encryption-key file | **all three private baseline hashes unchanged** |

The original repository was made public only after the pre-publication review. No paid plan, budget, spending restriction, provider subscription or deployed backend was created or changed. These are observed results for the specified frontend revision, not a guarantee of future availability or a penetration-test claim.

## Observatory redesign verification

The redesigned frontend was checked locally after implementation:

- **46 unit tests passed** across 6 files, including local API/auth/cache behavior, the static preview boundary, seven purpose-specific Intelligence guides in Pages and Local modes, keyboard navigation search, empty search results, dimension tabs and non-persistent appearance/motion controls.
- Both the normal `/` build and explicit `/PULSE/` Pages build passed. The Pages artifact validator accepted only the expected HTML/CSS/JavaScript, the locally bundled WOFF2 font and its exact OFL license file.
- **8 real Chrome/Playwright tests passed locally**: all destinations and reload, seven distinct Intelligence workbenches and their controls, no external/API requests or credential forms, dialog/keyboard search/tab behavior, dark/light axe WCAG A/AA checks, 320–1920 px reflow, mobile focus trapping/resize recovery, pause/resume and reduced-motion.
- Manual agent-browser local-workspace smoke used a **disposable temporary SQLite database**, a throwaway workspace token, and a mocked provider transport that rejects external HTTP. Workspace access → provider save/test → model registration → suite authoring → experiment creation → persisted history/detail → measured DNA all worked. This is integration-test evidence, not live-provider certification; its fixture data is never part of the static build.
- Production dependency audit reported **0 vulnerabilities**. The original two developer SQLite files and encryption-key file retained their previously recorded SHA-256 hashes.

Frontend commit **`fa688278693e25c8528f09706ae1df4720a26518`** was then pushed and its actual publication checked:

| Remote or public redesign check | Observed result |
| --- | --- |
| [Pages run 48363711578](https://github.com/FarhanDEV2010/PULSE/actions/runs/48363711578) | **build, deploy, verify: all successful**, including all five browser tests in Chromium before and after deployment |
| [CI run 48363711506](https://github.com/FarhanDEV2010/PULSE/actions/runs/48363711506) | **all five jobs successful**: Python 3.12/3.13, frontend, real PostgreSQL migrations and disposable Compose/proxy smoke |
| [Public demo](https://farhandev2010.github.io/PULSE/) from the development host without authentication | **5 Chrome/Playwright tests passed**, including dark/light accessibility, keyboard/dialog controls, mobile reflow and no-backend/no-storage assertions |
| All six public files and the actual uploaded Pages artifact | **HTTP 200** and **SHA-256 match** to the locally verified Pages build for every HTML/CSS/JS/font/license file |
| New Actions logs and uploaded static files | **97 log files plus 6 artifact files scanned**, no redacted Gitleaks findings or exact known-credential matches |
| Post-redesign complete Git-history scan | **5 commits scanned, no findings** |
| Original local database and encryption-key files | **all three private baseline hashes unchanged** |

This redesign publication did not create a backend deployment, make live-provider requests or change any budget/spending controls. Subsequent documentation-only commits do not change the deployed frontend revision.

## Migration safety evidence

The developer database was inspected read-only before adding the adoption helper. It contained the expected tables, an empty `alembic_version`, no provider/model/experiment/run records at that time, and the old 20-character failure-confidence column. The original file was never pointed at destructive migration round trips.

The adoption tests additionally cover:

- non-empty provider, benchmark, model, experiment, run and failure-evidence records;
- both the initial schema and the blind-arena schema;
- empty `alembic_version` adoption and upgrade to current head;
- preservation of ciphertext/Unicode/data digests;
- unknown schema, output overwrite, source=output, revision/schema disagreement, DDL differences and trigger refusal;
- existing key reuse, ambiguous-key refusal, invalid-key refusal and no-secret-output behavior.

Adoption is a copy-only SQLite procedure. It is not a PostgreSQL import, automatic backup, key rotation, or repair tool. A refusal means preserve the source and perform manual review; do not work around it with `stamp head`.

## Scope of the evidence

The verified runnable core is provider/model configuration, authored cases, asynchronous experiment execution, persisted run evidence, deterministic checks, DNA, selected analysis APIs, exports and guarded deployment configuration. The browser now presents distinct evidence-bound methodology guides for the advanced Intelligence destinations; those guides do not replace the connected analysis clients still to be built. The limitations in [FEATURES.md](FEATURES.md), [METHODOLOGY.md](METHODOLOGY.md), [SECURITY.md](SECURITY.md) and [ARCHITECTURE.md](ARCHITECTURE.md) are part of the result, not omitted work.
## Intelligence workbench differentiation release

Frontend commit **`baec533c5eb9a86729ac64f7e45f031695c41e6e`** replaced the repeated advanced-surface fallback with seven distinct evidence-bound guides in both Pages and Local targets. The guides are interactive methodology surfaces, not connected analysis clients: they do not fetch runs, call analysis APIs, manufacture results, collect credentials, or persist visitor choices.

| Check | Observed result |
| --- | --- |
| Local `npm test` | **46 tests passed across 6 files** |
| Local `npm run build:pages` and `npm run check:pages` | **passed**; 6 expected public files and no credential-pattern findings |
| Local Chrome/Playwright | **8 passed**; seven workbenches, workflow controls, accessibility, themes, 320–1440 px reflow and no-request/no-storage checks |
| Pages workflow [48388920971](https://github.com/FarhanDEV2010/PULSE/actions/runs/48388920971) | **build, deploy and public verify successful**; all three jobs successful |
| CI workflow [48388920754](https://github.com/FarhanDEV2010/PULSE/actions/runs/48388920754) | **all five jobs successful** |
| Chrome/Playwright against the public URL | **8 passed**; no API/external requests, console errors, failed responses or overflow findings |
| Public artifact comparison | **6/6 files HTTP 200**, with SHA-256 matching the local Pages build |

The live demo is [farhandev2010.github.io/PULSE/](https://farhandev2010.github.io/PULSE/). This release changes the frontend presentation and verification coverage only; it does not deploy a backend, make provider requests, or change cost/budget controls.

## English/Persian, introduction and motion release

The bilingual presentation adds explicit React messages, native RTL layouts and local Vazirmatn fonts, a memory-only first-visit Pages introduction, a continuous pulse sweep and contrasting light-theme DNA artwork. See [LOCALIZATION.md](LOCALIZATION.md) for scope and data boundaries.

- **52 unit tests passed across 7 files**, including translation-key/interpolation contracts, known diagnostic messages, language/direction round trips, Local access/dialogs, persisted statuses, exact authored payload preservation and explicit case-language metadata independent of the interface.
- Both **normal Local and Pages builds passed**. The Pages checker accepted **9 expected public files**: index, CSS, two JavaScript bundles, three local WOFF2 subsets and two complete OFL license files. No environment files, source maps or credential-pattern findings were present.
- **12 real Chrome/Playwright tests passed locally**: all English/Persian destinations and controls, seven distinct Intelligence guides, bilingual maker links/entry/reopening/reload, RTL search/tab/drawer focus, both-theme axe WCAG A/AA checks, 320–1440 px Persian reflow, continuous animation sampling, light/mobile DNA, pause and reduced motion. Pages request/storage assertions remained empty.
- An additional **Local-target Chrome smoke** intercepted every API response with isolated test fixtures. Seven core destinations passed both-theme axe checks and 320/390/768/1440 px reflow. Persian provider/model forms and suite authoring preserved exact submitted names/prompts and the independent default English case language. This was not a running backend or a live-provider test; fixture records are not shipped.
- Production dependency audit: **0 vulnerabilities**. Local Markdown links resolved. The original two developer database files and encryption-key file retained their previously recorded hashes.

Frontend commit **`35c743c03280c5b11f012770db58c830f91e3cac`** was then pushed and published:

| Remote or public bilingual-release check | Observed result |
| --- | --- |
| Pages workflow [48490743797](https://github.com/FarhanDEV2010/PULSE/actions/runs/48490743797) | **build, deploy and public verify successful**, including the browser suite in GitHub-hosted Chromium before and after deployment |
| CI workflow [48490743783](https://github.com/FarhanDEV2010/PULSE/actions/runs/48490743783) | **all five jobs successful**: Python 3.12/3.13, frontend, real PostgreSQL migrations and disposable Compose/proxy smoke |
| Public artifact comparison from the development host | **9/9 files HTTP 200**, with SHA-256 matching the local Pages build, including both font licenses and all three font subsets |
| Development-host Chrome against the public URL | **All 12 checks passed across runs**: 8 directly, 2 after retry, and the remaining introduction/motion checks in a separate **2/2 passing** run |
| Redacted Gitleaks scans | **no findings** in staged changes, Pages output or the complete 9-commit history through the release |

The development-host public-suite attempts encountered `ERR_TIMED_OUT` / `ERR_CONNECTION_RESET` during `page.goto`, and one attempt exceeded its global timeout. This is not a clean single-run pass from that host: the two unfinished checks were rerun separately and both passed. The full pre-/post-deployment suite did pass on the GitHub-hosted runner. The successful artifact comparison followed one retried connection reset as well.

The public Pages site remains frontend-only. No backend deployment, provider calls, saved visitor data or spending-control changes were part of this publication.
