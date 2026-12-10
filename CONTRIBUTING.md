# Contributing to PULSE

Thanks for helping make model evaluation clearer, more useful and more honest. Small, well-scoped changes are welcome: reproducible bugs, accessibility fixes, English/Persian copy, methodology improvements and tests are all valuable contributions.

## Before you start

- Read the [feature boundaries](docs/FEATURES.md), [methodology](docs/METHODOLOGY.md) and [security model](docs/SECURITY.md).
- Open an issue for substantial changes before implementing them. Describe the problem, proposed scope and how you will verify it.
- For a bug, include your build target (Local/Compose or Pages), OS/browser, redacted reproduction steps and expected versus actual behavior. Never upload a real workspace database or raw provider diagnostics.
- Keep pull requests focused. Explain what changed, what you tested and what remains unverified. Do not imply that mocked tests certify a real provider.

## Development and verification

Follow the [local setup](README.md#run-locally). Use a **disposable workspace** and throwaway test credentials; do not develop against an important database or replace its encryption key.

From the repository root, with the Python environment active:

```sh
cd backend
python -m pytest -q
cd ..
python scripts/check_migrations.py
python scripts/validate_deployment.py
cd frontend
npm ci --no-audit --no-fund
npm test
npm run build
npm run test:e2e:local
npm run build:pages
npm run check:pages
npm run test:e2e
```

Local and Pages builds share `frontend/dist/`; build them **serially**, not concurrently. Browser tests require a Playwright browser (`npx playwright install chromium`), or an installed Chrome via `PULSE_PLAYWRIGHT_CHANNEL=chrome`. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. Backend provider transport is mocked, and Local browser APIs are intercepted. No API key or paid request is needed.

Migration checks use temporary SQLite files. Never point destructive migration checks at a real PostgreSQL workspace. Docker/PostgreSQL/Redis validation needs a separate disposable runtime; static checks cannot replace it. See the [verification record](docs/VERIFICATION.md) and [coverage inventory](docs/TEST_COVERAGE.md).

For operator-led appearance and saved-evidence review, use the [manual checklist](docs/MANUAL_TESTING.md) on a separate workspace copy. The same guide explains which additional checks require Docker/PostgreSQL/Redis; local feature tests cannot certify that deployment path.

## Non-negotiable boundaries

1. **Preserve evidence.** Never invent metrics, fill unknown cost with zero, silently change a failed execution mode, or automatically launch suggested tests. Keep recorded conditions and authored prompts/responses intact.
2. **Keep Pages independent.** It must not contact a backend, collect credentials, persist visitor choices or automatically load third-party assets. Fixtures belong in tests, not the application bundle.
3. **Protect secrets and workspace data.** Do not commit `.env`, keys, tokens, databases, backups, raw diagnostics, private screenshots or ignored `artifacts/` content. Inspect additions and built output before sharing. If you suspect a leak, do not paste the value into a public issue.
4. **Maintain both languages and themes.** Add explicit React translation keys and Persian messages; do not translate authored data. Verify RTL, 320 px reflow, focus/keyboard behavior, contrast and reduced-motion. Keep fonts local and preserve their licenses.
5. **Keep provider activity deliberate.** Do not add background provider requests, retries, fallback modes or external widgets. A catalog check is not generation verification; an output limit is not a guaranteed spend cap.

## Images, dependencies and attribution

Use the [safe screenshot capture procedure](docs/assets/README.md) for public images. Never publish a screenshot from a populated private workspace. Explain new dependencies and preserve third-party license notices.

AI-assisted contributions are welcome when their use is described honestly and the proposed changes are reviewed and tested. Credit actual roles; do not fabricate contributor identities or commit history. PULSE's [project and collaboration credits](README.md#people-and-collaboration) distinguish the maintainer from the AI assistant.

By submitting a contribution, you agree that it may be distributed under the project's [MIT license](LICENSE).
