# Capability and verification inventory

This is a **surface-by-surface inventory**, not a claim of 100% line/branch coverage or proof that every configuration works. It supplements the [actual verification record](VERIFICATION.md). Tests use disposable databases, mocked transport and intercepted browser API fixtures unless explicitly described otherwise.

## Backend / CLI

The final local backend run passed **96 tests**, with one existing Starlette/httpx deprecation warning. Application provider HTTP is mocked; CLI redirect tests use a loopback-only server. No paid request is required.

| Surface | Covered behavior | Evidence source |
| --- | --- | --- |
| Health and overview | Database health, genuinely empty counts, unknown latency/cost, persisted aggregate behavior | `backend/tests/test_api.py` |
| Workspace boundary | Shared token gate, public health, rate limiting, unsafe URL validation and omission of credentials from errors | `test_api.py`, `test_connected_analysis.py` |
| Provider create/list/test/catalog refresh | Encryption at rest, no returned secret, exact API prefix, catalog-only requests, no implicit generation/registration or fallback | `test_api.py`, `test_route_surfaces.py`, `test_providers.py` |
| Model create/list/DNA | Registration, explicit pricing, observed metrics, deterministic category scores, unknown usage/cost, missing model | `test_api.py`, `test_route_surfaces.py` |
| Benchmark create/list/detail | Unicode-authored cases, references/language, exact single-suite/list payloads, missing suite | `test_api.py` fixtures, `test_route_surfaces.py` |
| Experiment create/list/detail | Multiple models/repetitions, invalid inputs, immutable condition snapshots, prompt variants, persisted success/error runs, missing resource | `test_api.py`, `test_connected_analysis.py`, `test_route_surfaces.py` |
| Standard/streaming provider execution | Exact request parameters, explicit streaming-only gateway case, genuine first-text timing, unknown streaming usage/cost, malformed responses/SSE, bounded safe HTTP diagnostics, no mode-changing retry | `test_api.py`, `test_providers.py` |
| Cancellation and queue failure | Active-state acceptance, terminal/repeated refusal, pre-execution cancel without provider request, queue-enqueue failure persisted with no run | `test_api.py`, `test_route_surfaces.py` |
| Deterministic evaluation / Diff | Reference normalization, JSON syntax versus score, literal/lexical differences, strict type-aware JSON equality, same case/variant/repetition and selected-side matching, failed-run and snapshot preservation | `test_providers.py`, `test_intelligence.py`, `test_connected_analysis.py` |
| Autopsy and adaptive suggestions | Stored error/evidence, original prompt/reference metadata, missing run/experiment, recommendation-only follow-up; reading suggestions creates no experiment/run or model request | `test_api.py`, `test_connected_analysis.py`, `test_route_surfaces.py` |
| Arena listing/start/manual pair/session/review list/vote/statistics | Server-selected successful matched pairs, randomized A/B, fields withheld before vote, stored snapshot metadata, saved review reopening, one vote, skip without preference, admin guards and invalid/missing records | `test_intelligence.py`, `test_connected_analysis.py`, `test_route_surfaces.py` |
| Optimizer | Complete expected matrix, positive finite non-negative recognized weights, quality/cost filters, incomplete-matrix refusal and unknown-cost exclusion rather than zero | `test_intelligence.py`, `test_connected_analysis.py` |
| Regression history | Honest empty history, compatible complete windows, sample minimums and descriptive threshold changes | `test_intelligence.py`, `test_connected_analysis.py` |
| JSON/CSV/PDF exports | Exact stored JSON, Unicode CSV/empty headers, invalid format/missing resource; basic PDF response signature | `test_intelligence.py`, `test_route_surfaces.py` |
| CLI | Token environment routing, JSON/CSV output, YAML suite import, safe error handling, unsafe URL/redirect refusal; entry-point help and wheel packaging | `test_cli.py`, local wheel/help commands |
| Environment setup / migration / deployment helpers | Existing-key reuse and ambiguity refusal, no environment overwrite, copy-only legacy SQLite adoption with data preservation/schema refusals, disposable migration round trip and production token-gate/startup smoke, static deployment assertions | `test_deployment_helpers.py`, `scripts/check_migrations.py`, `scripts/validate_deployment.py` |

The route inventory includes capabilities without browser controls: catalog refresh, cancellation, additional execution parameters, multi-case imports and exports are API/CLI boundaries, not missing browser test clicks. A basic PDF signature is not proof of typographic correctness; Persian PDF layout remains a documented limitation.

## Local browser application

The latest local frontend unit run passed **80 tests in 8 files**. The separate Local browser run passed **7/7 tests** using installed Chrome and isolated API interception; the release [remote frontend CI job](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846011) also passed all seven in Linux Chromium. The browser never contacts a real provider/backend in this suite; unexpected API and off-origin traffic is blocked.

| Destination / interaction | Covered behavior |
| --- | --- |
| Overview | Honest empty state, populated summary rendering and navigation; no Pages-disconnected claim in Local |
| Providers | Add form, exact provider payload, memory-only workspace token header, explicit catalog check and visible save/test errors |
| Models | Registration form, exact identity and null-price payloads, profile dialog, no-provider state and error handling |
| Benchmark Lab | Suite/first-case form, independent case-language metadata, unchanged authored prompt, suite-save errors, explicit response mode/output limit and exactly one launch POST |
| Model DNA | Selection and profile drawer, persisted metrics or honest unscored/empty state, visible retrieval error |
| Experiment history | List, inspect, immediately opened loading/error dialog, explicit retry, stored timeout rendering and focus restoration |
| Intelligence hub | All seven destinations present, exclusive workbenches and proper Local/Pages routing |
| Response Diff | Explicit same-experiment model selection/submission, unchanged inert authored output, empty/unmatched/error states |
| Blind Arena | No automatic start, server-selected blind display, one skip/vote then reveal, stored sessions, no eager experiment/model mapping in Arena |
| AI Autopsy | Stored run/error and recommendation-only evidence, no automatic follow-up execution |
| Cost Optimizer | Explicit ranking, invalidation after changed conditions, missing cost visible and cost-priority exclusion |
| Regression Monitor | Explicit one-time history read, empty windows or descriptive comparison; no automatic evidence retry/poll/focus/reconnect refetch |
| Persian Benchmark | Snapshot language metadata independent of interface locale, exact authored Persian output, honest absence of declared Persian suites |
| Community | Publication unavailable; no invented public feed |
| Settings / workspace access | Memory-only token, cache clearing on credential changes, no stored secret; real 401 shows an explicit bilingual unlock step, wrong-token message, token-field focus and recovery after reload without replaying mutations |
| Local maker introduction / Methodology | Correct Local backend wording, no static-disconnected claim; no analysis is launched by a guide |

`frontend/e2e-local/core.spec.ts` exercises the core save → catalog → register → author → explicit launch → history → DNA workflow and controlled failures. `frontend/e2e-local/intelligence.spec.ts` exercises the connected-evidence workflow and populated/empty/error layouts. Unit tests additionally verify no-focus/reconnect reload and the entire Local navigation/introduction wording boundary.

### Presentation matrix

- English and Persian, dark and light; native `lang`/`dir`, local fonts and authored-data preservation.
- Core destinations/forms and populated connected Intelligence workbenches audited with axe WCAG A/AA rules.
- **320 / 390 / 768 / 1440 px** reflow, including dialog bounds; wide Pages layouts also receive the existing desktop checks.
- Navigation-heading focus, dialog Escape/focus return, mobile drawer focus trap and desktop-resize recovery.
- Social link focus, animated icon/sheen/border and a measured 2.5% whole-button emphasis alternating every four seconds (eight-second cycle); group hover/focus pause, global pause/resume and system reduced-motion; optional links never initiate navigation by themselves.
- No visitor local/session storage and no automatic off-origin requests.

Automated axe and overflow checks are useful regressions, **not full manual accessibility certification**, a screen-reader audit or cross-browser proof. Native horizontally scrollable evidence tables/code blocks are intentional; the page and dialogs must still fit the viewport.

## Independent Pages build

The final local Pages browser run passed **13/13 tests** against the built preview, including the real-font/reload regression. Both normal and Pages TypeScript/Vite builds passed serially; the Pages checker accepted **9 expected public files** with no source maps, unexpected artifacts or high-confidence credential patterns. Release source `44956a8` also passed **13/13 before and after deployment** in the separate [remote Pages run](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846174); its actual uploaded/local/public files matched exactly.

`frontend/e2e/pages.spec.ts`, `intelligence.spec.ts` and `localization.spec.ts` cover every destination, distinct methodology tools, bilingual introduction/reopening, command search, tabs, both themes, mobile/RTL focus/reflow and motion. They assert the no-backend/no-credential/no-external-request/no-storage boundary. The unit API tests also refuse every connected-evidence method before `fetch` in Pages mode. No fixture result is shipped as a public observation.

The six [README screenshots](assets/README.md) were captured separately from this real static build at 2× resolution. Their script blocks API/off-origin requests and asserts empty storage. They show conceptual illustrations and honest empty evidence, not the private workspace.

## Real saved-workspace review, distinct from mocks

A separate loopback API + Vite smoke uses already persisted private observations. The final polish rerun passed **92 axe audits and 360 viewport checks**, including populated core/forms/scored DNA plus connected evidence tools, both languages/themes, Local methodology/introduction and four viewport widths. It does **not** launch experiments, test providers, generate responses, create Arena reviews or vote. Outbound provider HTTP and persisted writes are blocked; SQLite connections are query-only and reads use a temporary workspace token. Stored comparison/optimizer POSTs are read-only analysis. Private evidence, logs and identifiers stay in ignored artifacts, not this inventory or the screenshot gallery.

The [verification record](VERIFICATION.md) distinguishes the earlier connected-evidence smoke from the final polish rerun and records their actual audit/viewport totals. Private SQLite row digests and original database/key-file hashes are checked separately. Existing review-session test artifacts are disclosed rather than deleted or misrepresented as independent evaluations.

## Not verified here

- Docker image builds/startup, Compose/Nginx readiness, real PostgreSQL migrations and Redis worker runtime were not checked **locally**: executables/services are unavailable on this host. Release source `44956a8` passed **all five remote CI jobs** in [run 48618846011](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846011): Python 3.12/3.13, PostgreSQL migrations, disposable Compose/proxy startup and frontend including **7/7 Local browser tests**. Earlier failures, strict regressions and the successful separate public-site checks remain in the [release record](VERIFICATION.md#verified-publication-after-ci-corrections). Startup success does not verify Redis crash recovery.
- Broad live-provider compatibility, billing, endpoint TLS/egress security, independent model identity, statistical significance or quality rankings.
- Browser engines beyond installed Chrome, real-device touch behavior, a full assistive-technology audit or all possible authored-content lengths.
- Durability under process/worker crashes, acknowledged queue retry/recovery, production load and multi-user isolation. Those are not implied by the implemented single-workspace features.

No new paid/provider call or automatic retry/fallback was part of the polish checks or subsequent GitHub/Pages publication. Earlier limited operator-approved generation diagnostics are recorded separately in [VERIFICATION.md](VERIFICATION.md). The final [Pages workflow](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846174) published release source `44956a8` and passed **13/13 browser tests** before and after deployment; the final [CI run](https://github.com/FarhanDEV2010/PULSE/actions/runs/48618846011) passed all five jobs. Earlier Local reflow, font-reload and runner-setup failures remain in the historical record rather than being erased.
