# Verification record

This file records checks actually run locally and in explicitly identified remote workflows/public deployments. A passing local check is not a claim of a production deployment, live-provider certification, security audit or remote CI success. For the completed release, see [verified publication after CI corrections](#verified-publication-after-ci-corrections); earlier checkpoints and failures remain below.

## Passed locally

Commands were run from the repository root unless a working directory is shown. The Python environment was the repository `.venv` and the frontend used the installed lockfile dependencies.

| Check | Result | What it proves |
| --- | --- | --- |
| `cd backend; python -m pytest -q` | **96 passed, 1 Starlette/httpx deprecation warning** | Backend API, provider/evaluation/intelligence, connected-analysis matching/missing-data/blinding, complete route-surface inventory, CLI transport, deployment-helper and migration-safety tests; provider HTTP is mocked |
| `cd frontend; npm test` | **8 files, 80 tests passed** | API routing/error/auth, connected Diff/Arena/Autopsy/Optimizer/Regression/Persian clients, memory-only access/cache, bilingual 401 unlock/rejection recovery and stale-access response safety, Local backend-wording regression, explicit streaming/token limits and the static-preview/build boundary |
| `cd frontend; npm run build` | **passed** | TypeScript build and Vite production bundle; no empty manual-chunk warning in the latest build |
| `cd frontend; npm run build:pages; npm run check:pages` | **passed** | Explicit static demo build, `/PULSE/` asset references, expected artifact files and no high-confidence credential patterns |
| `cd frontend; npm run test:e2e` (installed Chrome) | **13 passed** | All Pages destinations in English/Persian, seven distinct guides, bilingual introduction/links and support invitations, no-backend boundary, RTL keyboard/focus, both-theme axe, reflow, continuous pulse and light DNA |
| `cd frontend; npm run test:e2e:local` (installed Chrome) | **7 passed** | Separate Local-target suite with intercepted test-only API fixtures: memory-only access, bilingual missing/wrong-token recovery including reload, core create/catalog/explicit-launch/history/DNA workflow, visible save/detail errors and retry, connected analysis, single blind vote/reveal, missing-cost/filter behavior, populated/empty/error states, both languages/themes, axe and 320/390/768/1440 px reflow; no real backend/provider requests |
| `python scripts/check_migrations.py` | **passed** | Disposable SQLite upgrade/current/check/downgrade/base/re-upgrade/check plus production-mode token-gate, failure-evidence and API startup smoke |
| `python scripts/validate_deployment.py` | **passed** | Static Compose, secret-boundary, migration-order, healthcheck, Nginx proxy, CI jobs and CI/Pages browser-image pins |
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
- audited provider billing, broad live-provider compatibility, independent remote-model identity verification, network TLS certification or a production backend deployment.

A later, explicitly approved short diagnostic did contact one configured gateway from the Local workspace; its limited evidence is recorded [below](#operator-approved-local-provider-diagnostic), separately from the mocked automated suites.

The CI workflow at commit `756dae7` did run remotely: [run 48300588956](https://github.com/FarhanDEV2010/PULSE/actions/runs/48300588956) completed successfully for both Python versions, frontend, PostgreSQL migrations and disposable Compose/proxy smoke. This is remote CI evidence, not a local Docker result or a production backend deployment. It does not certify Redis crash recovery or live providers. The [current release record](#verified-publication-after-ci-corrections) includes separately completed current-revision CI and Pages checks.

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

The verified runnable core is provider/model configuration, authored cases, asynchronous experiment execution, persisted run evidence, deterministic checks, DNA, analysis APIs, exports and guarded deployment configuration. The Local target now connects six advanced Intelligence tools to stored evidence; Pages retains distinct methodology-only guides, and Community publication remains unavailable in both. The [connected-intelligence record](#connected-local-intelligence--saved-evidence-only) preserves the original pre-publication Local checks; release-specific publication evidence is recorded separately. The limitations in [FEATURES.md](FEATURES.md), [METHODOLOGY.md](METHODOLOGY.md), [SECURITY.md](SECURITY.md) and [ARCHITECTURE.md](ARCHITECTURE.md) remain part of the result.
## Intelligence workbench differentiation release

Frontend commit **`baec533c5eb9a86729ac64f7e45f031695c41e6e`** replaced the repeated advanced-surface fallback with seven distinct evidence-bound guides in both Pages and Local targets. **At that revision**, the guides were interactive methodology surfaces, not connected analysis clients: they did not fetch runs, call analysis APIs, manufacture results, collect credentials, or persist visitor choices. The later Local client work was unpublished at implementation time and is recorded separately below.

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

## Support invitations and on-machine review — local evidence

The star and follow links now have separate green/blue palettes, concise English/Persian encouragement, an occasional low-opacity sheen and small decorative icon movement. Keyboard focus and hover share the same emphasis. They remain optional ordinary links, with no fake counts, automatic navigation, third-party widget, storage or new dependency. Pause freezes the decorations; reduced-motion removes animations and hover movement.

- **52 unit tests / 7 files passed**. Both normal and Pages builds passed; the Pages checker again accepted **9 expected public files**.
- **13/13 Chrome browser tests passed in one complete local run**. New coverage checks the support icon/sheen animation rules, keyboard-visible focus, pause/resume, reduced-motion, bilingual copy, both-theme axe audits, 320/390/768 px RTL button/dialog reflow, and empty external-request/storage logs. An initial version exposed overflow from the decorative pseudo-element in RTL; the sheen was contained inside the button and the full suite passed after that correction.
- A real **loopback-only Local API + Vite workspace** was launched at ports 8000 and 5173, alongside a separate Pages-mode design preview at port 5174. The API uses its own initially empty SQLite/key directory under ignored `backend/data/manual-test/`. Prior database/key hashes remained unchanged. No existing process or port was replaced, and no environment file or system-wide setting was changed.
- A read-only Chrome smoke against this running backend verified proxied database health, seven Persian core destinations and the local-mode introduction with an axe audit. The new workspace had no seeded provider, model, suite or experiment records; the smoke made no writes, provider requests or automatic external requests and found no browser errors/storage.

These invitation changes were checked locally for the requested on-machine review; the previously recorded public release evidence above does not certify this later update.

## Operator-approved local provider diagnostic

After the operator configured a real gateway and reported repeated HTTP 400 experiment failures, they explicitly authorized short real generation requests. The investigation did not publish or print credentials, raw provider bodies, authored prompts/responses, or private database contents.

- Read-only configuration checks and a catalog-only refresh confirmed that the complete configured API prefix and both configured identifiers were present in that gateway's catalog. Catalog success was not treated as generation verification or independent proof of model identity.
- **Four direct short generation diagnostics** used the non-private prompt `Reply with OK.` and `max_tokens=8`, with no automatic retry: one standard request per configured model returned HTTP 400 with `type=upstream_error`; one explicit streaming request per model returned HTTP 200 SSE and text. The gateway's error message gave no specific internal cause. These observations establish a working mode for that configuration at that time, not a reason every HTTP 400 occurs.
- The Local launch form now exposes **Response mode** and optional **Maximum output tokens**, translated in English/Persian. Standard remains the default; `stream` and optional `max_tokens` are explicit immutable snapshot conditions. There is no automatic mode change, fallback, retry, provider-specific hardcoding, or new dependency. The connection-test UI accurately says the catalog is reachable, not that generation is verified.
- HTTP diagnostics keep the status and only fixed allowlisted error type/code/parameter tokens from bounded JSON; arbitrary upstream messages, headers, URLs and bodies are discarded. Old generic run errors remain unchanged because their upstream detail was never stored.
- The local API was restarted only after an active-job check and a private SQLite backup, with the **same isolated database and encryption key**. The two Vite services and original private files were not replaced. Existing provider/model/suite and previous experiment details were unchanged after the restart and UI check.
- **One additional experiment was launched through real Chrome and the Local UI**, using a clearly named short diagnostic suite, both configured models, one repetition, explicit streaming and `max_tokens=8`: **2/2 runs succeeded**, the short reference was present, genuine time-to-first-text and latency were stored, and the Persian history/detail dialog showed completion. Exactly one experiment POST was observed; no automatic retries, browser external requests, page errors or browser-storage writes occurred. Existing operator records were compared unchanged. The diagnostic suite and result remain in the private Local workspace for inspection.
- The launch dialog passed both-theme axe WCAG A/AA audits and **320/390/768/1440 px** Persian reflow checks. One initial automation attempt stopped at an exact-label selector before any save or generation; after correcting the selector, the one-shot UI test passed. The normal TypeScript build initially caught a missing return annotation on the recursive diagnostic translator; that annotation was added before the successful builds.
- Regression validation: **56 backend tests passed** (one existing Starlette/httpx warning; all provider HTTP mocked), **54 frontend tests across 7 files passed**, normal and Pages builds passed, the Pages checker accepted **9 public files**, and **13/13 Chrome Pages tests passed in one run**. New tests cover exact submitted mode/limit values across language changes, safe diagnostics and body omission, bounded/oversized errors, no implicit retries, persisted streaming conditions/TTFT, unknown usage/cost and preservation of failed history.

Total approved generation activity for this investigation was **six short requests**: four direct diagnostics plus two model calls from the single UI experiment. This is not a provider certification, billing audit, quality evaluation or guarantee of future availability. `max_tokens` is provider-dependent and not a guaranteed monetary cap. Streaming usage and estimated cost remain `null`, not zero; the worker collects SSE internally rather than streaming live tokens to the browser. **At this diagnostic checkpoint**, the changes had not been committed, pushed or published. Later source/static publication is recorded separately; Pages never gains a backend, provider requests or visitor data.

## Connected Local intelligence — saved evidence only

The working tree now connects Local Response Diff, Blind Arena, AI Autopsy, Cost Optimizer, Regression Monitor and Persian Benchmark to persisted workspace records. Community remains unavailable for publication. No new provider generation/catalog request, mode-changing fallback, spend-control change, commit, push or deployment was part of this work.

- **77 backend tests passed**, with the one existing Starlette/httpx warning. New stored-fixture coverage checks snapshot prompt/model preservation, selected comparison sides, strict JSON value equality, case/variant/repetition matching, anonymous server-selected Arena pairs, saved-session access, one vote/reveal and admin guards, invalid optimizer weights, absent-model/incomplete-matrix refusal, unknown streaming cost and complete compatible regression windows.
- **75 frontend unit tests passed in 8 files**. New connected-client and transport tests cover explicit submissions, vote/reveal/skip, no automatic retry, mismatched/empty/error states, ranking invalidation on changed conditions, unknown-cost exclusion, recommendation-only follow-up, exact authored Persian text (including inert HTML-like strings), and no focus/reconnect evidence reload. Pages rejects every new API method before `fetch`.
- Both **normal Local and Pages TypeScript/Vite builds passed serially**; the Pages checker accepted **9 expected public files**, with no sourcemaps, unexpected files or high-confidence credential-pattern findings. Test fixtures are not imported by application source or bundled into Pages.
- **3/3 reproducible Local-target Chrome/Playwright tests passed in one complete run**, using `npm run test:e2e:local` with installed Chrome. The separate configuration starts Vite on loopback port 5175 and intercepts every API response; unmatched API/external requests are blocked. It covers explicit comparison, one blind vote and identity reveal, Autopsy, missing cost and changed optimizer filters, descriptive regression rendering, Persian snapshot metadata, Community unavailability, populated/empty/error states, English/Persian, dark/light axe WCAG A/AA, 320/390/768/1440 px reflow, heading/drawer keyboard focus and empty browser storage. Initial harness assertions were narrowed to one of two Persian run summaries before the full pass; no product fix was needed for those selector failures.
- **13/13 Pages Chrome/Playwright tests passed in one complete run** against the local built preview. No backend/external requests, credential forms or visitor storage were introduced. This was not a public deployment check.
- A separate real **loopback Local API + Vite saved-evidence smoke** used the existing private workspace, not browser API fixtures. The API process disabled outbound HTTP transport; the browser permitted only same-origin reads plus comparison/optimizer analysis POSTs and blocked experiment/provider/review writes. Stored Diff output matched its API payload, both an awaiting-vote and an already-voted Arena session reopened correctly, Autopsy displayed the persisted timeout, the optimizer excluded unknown costs rather than zeroing them, Regression honestly showed no compatible history, and Persian outcomes/Community boundaries loaded. **40 axe audits and 152 viewport checks passed**, with no page/console errors, forbidden requests or storage writes. No new Arena session or vote was written by this final smoke.
- Earlier development smoke attempts had already created **3 local Arena review sessions**, including recorded test choices. They remain distinguishable review artifacts, not independent evaluators or benchmark-quality evidence, and were not deleted or silently restored away. A final read-only row-digest comparison with the pre-work SQLite backup showed **only `arena_sessions` changed**; all provider/model/suite/case/experiment/run/failure records remained exact matches. Counts remained **6 experiments, 26 runs and 17 failure records**, with no active experiments. Original private database/key-file hashes were unchanged; baseline/final checks and smoke reports remain in ignored local artifacts, not public output.

- During teardown, the verification API was intentionally stopped before Vite. Subsequent `/overview` and `/experiments` reads received `ECONNREFUSED` in the Vite proxy log until the temporary frontend server was also stopped. These were post-smoke local requests from the existing core-workspace refresh behavior, not provider requests or failures in the completed browser suites; connected Intelligence evidence queries retain their explicit-only refresh behavior.

Chromium's bundled executable was absent on this machine, so these browser checks used the already installed Chrome through `PULSE_PLAYWRIGHT_CHANNEL=chrome`; no browser dependency install was needed. At this checkpoint the changes were local and uncommitted, and the earlier published releases did not include them. Later publication is separate evidence; these checks do not establish broad provider compatibility, statistical significance, multi-browser accessibility or production availability.

## Readability, warmer presentation and README polish — local working tree

This pass preserves the observatory identity while softening the dark surfaces with teal/amber layers and the light surfaces with cream/forest colors. Shared `rem` typography replaces many tiny one-off sizes across the shell, forms, methodology and evidence panes; body/lead copy is 14–15 px at the default root size, with 11–13 px short technical/caption text. Introduction copy is shorter, the maker card has more room, and hero actions wrap. Star/follow links gain a restrained traveling border highlight with a static-border fallback, hover/focus pause and reduced-motion support. No third-party widget, automatic navigation or saved visitor setting was added.

Static-disconnected wording and the demo-details modal now belong only to Pages. Local introduction text says it uses the configured backend; methodology guides say no analysis runs in the guide rather than implying the workspace is disconnected. Real connection/access errors remain visible. This is a build-target wording correction, not a new health probe or a claim that every configured backend is reachable.

### Issues found and fixed

- Experiment detail previously opened only after successful data retrieval, so a failed request left no visible drawer/error. It now opens immediately, presents loading/error states and offers an explicit **Retry loading experiment** action.
- Suite-save errors were not rendered in the create tab. Failed saves now keep the form and error visible without repeating the mutation.
- Populated DNA review found horizontal overflow on mobile when a Recharts tooltip retained an out-of-bounds position during resize. The chart now contains tooltip overflow, tooltip text can wrap and long model identity text wraps inside the profile. Chart labels are 13 px with theme-aware grid/tick/tooltip/bar colors.
- Initial light-theme sidebar contrast failures were corrected by darkening the muted label token before the complete passing runs.

### Verification and honest coverage

- **96 backend tests passed**, with the existing Starlette/httpx warning. The added route-surface cases cover catalog/list/suite payloads, missing resources, active cancellation, exact Unicode JSON/CSV exports, queue-enqueue failure persisted without provider requests, and recommendation-only follow-up with no new experiment/run/generation. Existing backend tests were reused for deterministic scoring, standard/streaming behavior, immutable snapshots, error evidence, complete-matrix optimizer, compatible history, Arena, CLI/auth and safe migration.
- Frontend verification includes **76 unit tests / 8 files**, both TypeScript/Vite build targets, the **9-file** Pages checker and **13/13 Pages browser tests**. The expanded Local suite contains **6 tests** covering the core workflow and failure states as well as all connected tools; it uses intercepted disposable API fixtures, not a real backend or provider. Populated DNA assertions now exercise a scored chart, both-theme bar color, readable labels and reflow rather than testing only the unscored state.
- The full capability/destination matrix and remaining limitations are documented in [TEST_COVERAGE.md](TEST_COVERAGE.md). This is not 100% line/branch coverage, full accessibility certification or a claim that all provider/runtime combinations work. Docker, PostgreSQL and Redis executables were unavailable locally; the historical remote CI evidence did not certify the then-uncommitted polish checkpoint.
- A separate final **real loopback API + Vite** saved-workspace smoke passed **92 axe WCAG A/AA audits and 360 viewport checks**. It covered all connected workbenches plus populated core destinations, forms, scored DNA, methodology and Local introduction in English/Persian and dark/light at 320/390/768/1440 px. The temporary backend used the existing private SQLite/key with query-only connections, blocked all persisted writes, gated reads with a temporary token and disabled outbound HTTP. The browser allowed only same-origin reads and read-only comparison/optimizer POSTs. No provider request, experiment launch, new Arena session/vote, page/console error, forbidden request or browser-storage write occurred.
- Early extension attempts stopped on an overly strict DNA label selector and then the actual chart overflow. The selector and product layout were fixed before the successful final saved-data smoke. The temporary frontend stopped before the API, both process trees were terminated, and the existing database/key byte hashes remained unchanged. The automated fixture suite separately waits for chart layout/rendering to settle when evaluating responsive geometry.

### Public assets, credits and private-data preservation

The README now has an original vector mark, a product introduction, a six-image actual-interface gallery, explicit Local/Pages boundaries, capability table, setup/methodology links and side-by-side **Farhan / Claude** role credits. Claude is described honestly as an AI development collaborator, not a human maintainer or a fabricated GitHub contributor account. No commit metadata/history was manufactured. A new [contribution guide](../CONTRIBUTING.md) describes safe fixtures, localization/accessibility and evidence boundaries.

The six PNGs were captured from the real, unseeded static build at **2× device resolution**, including dark/light, English/Persian/RTL, methodology, introduction and mobile. The capture script rejects API/off-origin traffic and asserts empty page-error/storage logs; the images were visually inspected for private data and honest empty states. Only selected public images and their [provenance](assets/README.md) are included, not ignored artifact directories or private workspace screenshots.

A fresh read-only preservation comparison confirmed the private workspace hash is **identical to the connected-analysis final checkpoint**. Against the pre-analysis backup, the only changed table remains the previously disclosed **Arena sessions, 0 → 3**; all provider/model/suite/case/experiment/run/failure rows are exact matches. Counts remain **6 experiments, 26 runs, 17 failure records and no active experiments**. Original private database/key-file hashes are unchanged. Candidate tracked and non-ignored new source/docs/assets plus built Pages files were scanned with redacted Gitleaks and exact known-private-value comparisons: **0 findings**, with documentation links resolving. Private reports/logs and database/key files remain ignored and untracked. This is a bounded credential review, not proof that no unknown secret exists.

No new provider/catalog request, paid generation or spending-control change was part of this polish. Commit/push/publication had not yet been authorized at this checkpoint; the subsequent authorization and release checks are recorded below rather than retroactively counted as local polish evidence.

## Access recovery and alternating support invitations — publication preparation

The operator subsequently authorized committing and publishing the completed working tree to GitHub and Pages. Before publication, a Local **401** was changed from a generic surface-load error to an explicit bilingual unlock step. It explains tab-memory access, offers a focused token form and distinguishes a rejected token. Applying/clearing access cancels stale query observers and clears confidential cached responses; older in-flight 401s cannot override a newer access attempt. Authentication remains enabled, tokens are neither embedded nor persisted, and failed mutations are never replayed automatically. The Pages build still mounts no workspace-access form and performs no backend request.

Star and Follow now receive a **2.5% scale emphasis** in a shared **8-second cycle**, offset by **4 seconds**: Star, then Follow, with a quiet rest. The motion does not change layout. Hover or keyboard focus anywhere in the support group pauses both links and their border/sheen/icon decorations; toolbar pause and system reduced-motion also work. Browser tests seek the actual CSS animation frames to verify scale/timing without waiting through cycles.

Validation after these changes: **80 frontend unit tests in 8 files**, **7/7 Local browser tests**, **13/13 Pages browser tests**, normal/Pages builds and the **9-file** static-artifact checker all passed. Disposable SQLite migration/production-mode startup and static deployment checks passed again. A separate real loopback browser check exercised missing/wrong/correct token, populated workspace recovery, Persian/RTL and reload clearing, with **zero mutations, provider requests, storage writes or page errors**. The prior full saved-evidence audit remains distinct evidence; it was not relabeled as a new run. The six static README screenshots were regenerated from the current Pages build. The CI frontend job now also runs the isolated Local browser suite.

Publishing the source and static Pages interface does not deploy a backend or expose the private Local review workspace. At this preparation checkpoint, remote Actions/deployment results were still pending; the observed results follow separately below.

## Connected tools, access recovery and readability publication

Source commit **`5c573b7fb224ac8394f0cc029b02d686af168fc1`** was pushed to `main` after the operator explicitly authorized GitHub/Pages publication.

| Check for `5c573b7` | Observed result |
| --- | --- |
| [Pages run 48609649750](https://github.com/FarhanDEV2010/PULSE/actions/runs/48609649750) | **build, deploy and unauthenticated live-site verify all successful**; the 13-test Pages browser suite passed before and after deployment |
| [CI run 48609651342](https://github.com/FarhanDEV2010/PULSE/actions/runs/48609651342) | Python **3.12/3.13**, real PostgreSQL migration round trip and disposable **Compose/proxy smoke passed**; frontend unit/build steps passed, but **2/7 Local browser tests failed** on 320 px reflow |
| Public static files and actual uploaded Pages artifact | **9/9 files HTTP 200**, byte-for-byte/SHA-256 match to the tested local build |
| Completed workflow logs and static output | **98 log files / 8,089 lines**, artifact and public files scanned with redacted Gitleaks and known-private-value comparisons; **0 findings** |
| Complete Git history through this source release | **11 commits scanned; no Gitleaks findings** |

The CI failure was a real layout issue, not an access/provider failure: the English Benchmark Lab heading and its action lacked a wrapping rule, and Linux Chromium placed the action about **2.2 px outside a 320 px viewport**. Windows Chrome's different text metrics had not exposed it. The correction enables heading wrapping below 580 px for **both** languages; the Local browser suite additionally asserts the computed wrapping rule while keeping the original strict no-horizontal-overflow checks. No test was removed, skipped, given a tolerance or automatically retried to conceal the failure. After this correction, local verification passed **80 frontend unit tests / 8 files, 7/7 Local browser tests, 13/13 Pages browser tests**, both build targets and the **9-file Pages checker**. The six static gallery captures were regenerated without backend/external requests, browser storage or errors; only the Persian light overview PNG differed.

### Narrow-heading correction and public font-reload regression

Correction commit **`32e0e0d1b6f608a10dea40a69a39c0b8c74ec386`** was pushed to `main`:

- [CI run 48614053169](https://github.com/FarhanDEV2010/PULSE/actions/runs/48614053169) passed **all five jobs**: Python 3.12/3.13, frontend including **7/7 Local browser tests**, PostgreSQL migrations and disposable Compose/proxy smoke. A fresh local backend rerun also passed **96 tests**, with the existing Starlette/httpx warning. Redacted Gitleaks scanned **12 commits with no findings**.
- [Pages run 48614053386](https://github.com/FarhanDEV2010/PULSE/actions/runs/48614053386) passed its build and deployment, including **13/13 preview tests**, but the public verify job passed **12/13**. Its asset/reload test observed a failed Vazirmatn Latin font request, not an HTTP error response.
- A controlled loopback reproduction delayed **only the real static font asset**. Rapid navigation left it loading; the test's own reload then cancelled it with **`net::ERR_ABORTED`**. Waiting for font completion eliminated that cancellation in the same reproduction. The follow-up test holds that real request until traversal finishes, then requires **HTTP 200, completed response, `document.fonts.ready` and a loaded font** before reload. It does not substitute asset bodies, ignore aborts, relax network/overflow assertions, add sleeps or retry failed tests. Failure diagnostics now include the browser network-error text.
- A separate development-host attempt against the public URL was **not successful**: **8 tests passed, 3 navigation attempts failed with timeout/connection reset and 2 tests did not run** before the unchanged global timeout. All nine public-file hashes matched before that attempt. This is recorded as failed host/network evidence, not replaced with the earlier local preview or remote result; a completed later public check is required for a host-browser success claim.

The corrected font/reload test passed on its own and in a fresh **13/13 Pages browser run**; **80 frontend unit tests / 8 files** also passed. This follow-up changes only the browser test and documentation, not the served application.

### Browser-runner dependency correction

The font-test correction was published as **`097a2b92934604eb5154c2fd754e869b9aa27563`**. [CI run 48617283614](https://github.com/FarhanDEV2010/PULSE/actions/runs/48617283614) passed **all five jobs**. [Pages run 48617283745](https://github.com/FarhanDEV2010/PULSE/actions/runs/48617283745) passed build, all **13 preview tests** and deployment, but its public verify job **did not reach the tests**: its `ubuntu-latest` runner used **Ubuntu 26.04**, and Playwright's dependency installation failed because several required font packages had no available candidate. This is recorded as an infrastructure/setup failure, not a passed public-browser check or an application regression.

All **9 public files** for `097a2b9` returned HTTP 200 and matched the tested local build and actual uploaded artifact byte-for-byte. Its **97 completed log files / 7,303 lines**, artifact and public files passed redacted Gitleaks and exact-known-private-value comparisons with **0 findings**. Earlier attempts at the separate `32e0e0d` output audit stopped on development-host connection resets and were not claimed as completed audits. A later completed audit scanned **98 logs / 8,045 lines** for that revision and confirmed **9/9 uploaded/local/public files matched**, with **0 findings**; its static bytes are unchanged by the subsequent test/runner-only revisions.

CI's frontend and Pages' build/verify browser jobs now explicitly select **`ubuntu-24.04`**, leaving backend/container job selection, browser assertions, zero retries, timeouts and permissions unchanged. `scripts/validate_deployment.py` checks all three browser-job image pins and passed locally. No browser setup failure is suppressed and no provider/paid service is involved. At this correction checkpoint, the final workflow and public-browser/artifact results were still pending; the observed results follow separately below.

### Verified publication after CI corrections

Release source **`44956a835f740851c0fca729edc6ad0242bc25f5`** was pushed to `main` and completed its release checks:

| Check for `44956a8` | Observed result |
| --- | --- |
| [CI run 48618846011](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846011) | **All five jobs successful**: Python 3.12/3.13, frontend including **80 unit tests and 7/7 Local browser tests**, real PostgreSQL migrations and disposable Compose/proxy smoke |
| [Pages run 48618846174](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846174) | **Build, deploy and public verify all successful**; all **13 Pages browser tests** passed in Linux Chromium both before and after deployment |
| Actual uploaded Pages artifact and unauthenticated public files | **9/9 files HTTP 200** and byte-for-byte/SHA-256 match to the tested local Pages build; workflow source and HTTPS enforcement confirmed |
| Completed workflow logs, artifact and public files | **99 log files / 7,837 lines** plus the downloaded static output scanned with redacted Gitleaks and exact-known-private-value comparisons; **0 findings** |
| Complete Git history through this release | **14 commits scanned; no Gitleaks findings** |
| Original private files and saved-evidence workspace | Preservation/known-value checks passed again over **125 candidate public source files + 9 static files**; original database/key hashes and the saved-evidence workspace hash unchanged; private artifacts ignored/untracked |
| Fresh local backend/migration/deployment checks | **96 backend tests passed** with the existing Starlette/httpx warning; disposable SQLite migration round trip/production-mode token gate/startup and static deployment/image-pin checks passed |

A separate development-host public Chrome attempt passed **9 tests**, with **4 not run** when the unchanged **180-second global timeout** expired; no individual assertion failure was reported. It is an **incomplete host run**, not a 13-test success. All nine public files matched before that attempt. A later host-only attempt invoked the three unchanged files separately with **zero retries and unchanged per-test/global timeouts**: Intelligence passed **3/3**; localization passed **1**, failed **3** at `page.goto` with `net::ERR_TIMED_OUT`, and left **1** unrun at its global deadline. That attempt stopped before the Pages file and its final hash comparison, so it is also **incomplete**, not an aggregated 13-test success. The completed 13-test Linux Chromium public-site run above is separate evidence, not a relabeling of either host attempt. No further repeat-until-green loop or timeout increase was used.

The project's automatic release checks completed at `44956a8`; these documentation-only updates record observed results and clarify the still-incomplete development-host browser attempts without changing that deployed SHA. Original private values remain absent from the reviewed public material. Documentation links and fragment anchors were rechecked before publishing the record.

The successful release retains strict viewport/network assertions, memory-only access and explicit provider/mutation actions. Subsequent documentation-only changes record these observed results; they do not redeploy or change the frontend release SHA. The CI failures and incomplete host attempts above remain part of the history.

This publication exposes only reviewed source/docs/assets and the frontend-only static interface. It does not deploy a backend, collect visitor data, publish the private Local workspace, call providers or change any budget/spending control. Remote Compose/PostgreSQL success is distinct from the Docker-less host's local evidence, and does not certify Redis crash recovery or production operation.

### Subsequent operator-requested manual Local session

After the completed verification/teardown above, the operator requested a real browser session on this machine. A new **private SQLite backup copy** of the saved workspace was created with the same encryption key; the original database and key hashes were checked unchanged. Standard Local FastAPI (SQLite / in-process execution) and Vite were started on **loopback only**, and a visible Chrome window was opened in Persian/RTL with workspace access applied only to tab memory. API health, unauthorized-read refusal, authenticated reads through the direct API and frontend proxy, and a populated non-Pages overview were checked. Startup made no provider request or experiment/review mutation.

These two Local services are **intentionally left running for the operator's manual review**, distinct from the terminated final-smoke services. The copy is private, not anonymized: an explicit provider test/experiment still reaches the same real provider account and may incur charges. Reload clears browser access by design; the temporary access file and launcher logs stay ignored/untracked. No container/runtime certification or extra automated test count is inferred from this startup. A new [manual review guide](MANUAL_TESTING.md) covers safe appearance/evidence checks, deliberate saves/execution and the roles of Docker, PostgreSQL and Redis.
