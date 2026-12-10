# Frontend-only GitHub Pages

## Verified publication

The live demo is **https://farhandev2010.github.io/PULSE/**. The connected-tools/readability/access release at source commit **`5c573b7fb224ac8394f0cc029b02d686af168fc1`** was published through [Pages run 48609649750](https://github.com/FarhanDEV2010/PULSE/actions/runs/48609649750): **build, deploy and unauthenticated live-site verification all succeeded**, with all 13 Pages browser tests passing before and after deployment. All **9 public files** returned HTTP 200 and matched both the tested local build and the actual GitHub Pages artifact byte-for-byte. The completed workflows' 98 log files / 8,089 lines and static output were scanned with redaction and known-private-value comparisons: **no findings**.

The separate source [CI run 48609651342](https://github.com/FarhanDEV2010/PULSE/actions/runs/48609651342) caught a real 320 px English Local heading overflow in 2 browser tests. Correction commit **`32e0e0d1b6f608a10dea40a69a39c0b8c74ec386`** passed **all five CI jobs**, including all seven Local browser tests, in [run 48614053169](https://github.com/FarhanDEV2010/PULSE/actions/runs/48614053169). Its [Pages run 48614053386](https://github.com/FarhanDEV2010/PULSE/actions/runs/48614053386) built and deployed successfully but caught a test-initiated font-download cancellation during the public reload test (12/13 passed). Follow-up `097a2b9` passed all CI jobs and 13 preview tests and deployed, but public verification stopped before testing when Ubuntu 26.04 lacked Playwright dependency packages. Its **9/9 public files** matched the local build and uploaded artifact; **97 logs / 7,303 lines** and static output passed credential scans. Browser jobs are now pinned to Ubuntu 24.04 LTS. The reproductions, corrections and exact follow-up results are recorded in [VERIFICATION.md](VERIFICATION.md#browser-runner-dependency-correction); build/deploy and public verification are not conflated. Historical releases remain in that record.

## Two separate build targets

- `npm run build` keeps base `/` and the normal API-enabled local/Compose workspace.
- `npm run build:pages` uses Vite mode `pages`, base `/PULSE/`, no `.env` loading, no exposed `VITE_*` variables, and no sourcemaps.
- `npm run preview:pages` serves the built demo locally. Open `/PULSE/`, not a fabricated backend endpoint.

The **Pages browser UI** includes distinct evidence-bound methodology guides for each advanced Intelligence destination. They explain the relevant workflow and keep absent data visible, but do not fetch runs, execute analysis or generate findings. This does not limit the separate Local/Compose target: it has connected stored-evidence tools for Response Diff, Blind Arena, AI Autopsy, Cost Optimizer, Regression Monitor and Persian Benchmark, in addition to provider/model/benchmark/history/DNA controls. Community publication remains unavailable in both. Local credentials, saved results and analysis clients are never activated by a Pages visit; see [feature boundaries](FEATURES.md).

The demo does not mount workspace API queries or mutation forms. All API methods defensively reject before `fetch`; attempted workspace tokens are discarded, and the access component refuses to show its form. Provider keys and workspace tokens must never be embedded or entered here. No data is saved. Manrope and Vazirmatn variable fonts are bundled locally with complete SIL Open Font Licenses; no third-party font requests are made.

On every fresh Pages visit, a dismissible bilingual introduction explains the frontend-only boundary and introduces the maker, with optional GitHub profile/repository/issues and X links. These are ordinary outbound links, not remote profile embeds or automatic requests. A footer button reopens the introduction. A toolbar button switches the entire UI between English and Persian; the Persian edition uses local Vazirmatn, RTL layouts and direction-aware controls. Language, theme, motion, and introduction visibility are memory-only and reset on reload. See [LOCALIZATION.md](LOCALIZATION.md).

## Repository visibility and costs

GitHub Free requires a public source repository for Pages. After an authorized pre-publication review, this repository was made public; neither a subscription nor an Actions budget was changed. Source code, commit metadata and compiled frontend assets are public. Pages is not an authenticated workspace and does not host the Python API, worker, database, Redis, or inference providers.

Use only standard public-repository Linux runners. No custom domain, larger runner, hosted database, or paid service is provisioned by this workflow. Never adjust spending controls to work around a failed run.

## Deployment workflow

`.github/workflows/pages.yml` runs for frontend/workflow changes pushed to `main`, or a manual dispatch. It:

1. Checks that Pages is already enabled through `actions/configure-pages`.
2. Installs lockfile dependencies and runs unit tests.
3. Builds the explicit static demo and tests the built `/PULSE/` site in Chromium.
4. Validates `dist/` contains only expected HTML/CSS/JavaScript, bundled WOFF2 fonts, the two complete font-license text files, and correct asset paths.
5. Uploads **only `frontend/dist`**, not the repository, `.env`, backend files, or databases; artifact retention is one day.
6. Deploys through `actions/deploy-pages` only after build/tests pass, with `pages: write`, `id-token: write` and the `github-pages` environment.
7. Opens the real public site without authentication and repeats the browser checks.

Only the deploy job gets Pages write/OIDC permissions; repository credentials are not persisted by checkout. The workflow uses GitHub's automatically scoped token, not a repository secret or a personal token in the build. Configure Pages through the API with `build_type: workflow` (the Settings source is **GitHub Actions**). Any future return to a private repository may remove Pages availability on the current plan.

## Verification

From `frontend/`:

```sh
npm test
npm run build:pages
npm run check:pages
npx playwright install chromium
npm run test:e2e
```

The browser tests check every sidebar destination, disabled provider/experiment actions, no credential inputs, correct project asset/font paths, reload, mobile navigation, empty browser storage, no JavaScript errors/HTTP failures and no external/API requests. They also cover keyboard search, empty search results, dialog Escape/focus, dimension tabs, dark/light automated axe checks, responsive layout from 320–1920 px, drawer focus trapping/resize recovery, animation pause/resume and system reduced-motion. Search only filters English/Persian navigation labels and descriptions locally; it does not submit or save the search text. Language, appearance and motion preferences last only for the mounted tab. Additional browser tests exercise the entry introduction, external-link boundaries, complete English/Persian copy round trips, RTL keyboard controls, Persian accessibility/reflow in both themes, continuous pulse timing, light-theme DNA visibility and social-border pause/reduced-motion behavior.

The README gallery uses the same real static build, never a populated private workspace. See [image provenance and the reproduction command](assets/README.md). Its loopback capture script blocks API/off-origin traffic and checks empty storage. Documentation images are separate repository assets; the Pages workflow still uploads only `frontend/dist/`. Local captures alone never update the published site; the release-specific workflow/artifact checks above establish publication.

To check an already published site instead of starting the local preview, set the **non-secret** `PULSE_PAGES_TEST_URL` process variable to the confirmed deployed URL and run `npm run test:e2e`. `PULSE_PLAYWRIGHT_CHANNEL=chrome` can use an already installed Chrome for local tests.

Passing unit tests or a local preview is not a deployment result. Only a successful real Pages workflow/deployment and unauthenticated HTTP/browser checks establish publication. Live backend/provider behavior is outside this demo's scope.
