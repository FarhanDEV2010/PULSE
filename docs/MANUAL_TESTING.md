# Manual review and optional runtime services

**برای تست دستی روی سیستم خودتان، نسخهٔ Local متصل به بک‌اند را باز کنید، نه سایت Pages.** SQLite و اجرای درون‌فرایندی برای بررسی قابلیت‌های برنامه کافی‌اند؛ اما این بررسی جای تست استقرار Docker / PostgreSQL / Redis را نمی‌گیرد.

## Which edition are you testing?

| Edition | Typical address | What to expect |
| --- | --- | --- |
| Local | `http://127.0.0.1:5173/` | Vite → FastAPI, real workspace records, memory-only workspace access, SQLite and in-process execution by default |
| Compose | `http://127.0.0.1:8080/` | Nginx → FastAPI, PostgreSQL persistence and a separate worker receiving experiment IDs through Redis |
| Pages | [Public interface tour](https://farhandev2010.github.io/PULSE/) | Static methodology/appearance preview; backend-unavailable notice is correct, no credentials, storage or inference |

Start Local with the [README instructions](../README.md#run-locally). A running development server uses the source working tree; Pages shows only the successfully deployed static revision, not your Local workspace. Check the [release record](VERIFICATION.md) when comparing versions. Do not use `vite preview` as a substitute for the Local API proxy.

## Protect your workspace first

- Prefer a new disposable workspace or a **separate SQLite backup copy** with the matching original encryption key. Stop active jobs before copying and use SQLite's backup API rather than copying a live database file without its WAL state.
- Keep the source database/key untouched. A copy still contains private prompts, responses and encrypted provider credentials: it is not sanitized or safe to publish.
- A copied provider configuration still uses the same real provider account. Launching an experiment from the copy can incur real charges; copying data does not create a provider sandbox or duplicate account credit.
- Keep API/UI bound to `127.0.0.1`; do not disable the workspace token, put it into a URL, bundle it in Vite or save it in browser storage.
- A Local **401** now opens an explicit **Unlock your local workspace / ورود به فضای کاری محلی** step instead of the generic surface-load error. Choose **Enter workspace token / وارد کردن توکن فضای کاری**. A rejected token has its own message; this is an access requirement, not evidence that the backend is down. The UI does not bypass authentication, persist access or replay a failed mutation.
- Use **Workspace access / دسترسی به فضای کاری** to apply the private server token. It is not a provider API key. Reloading the page intentionally clears it; re-enter it through the same form.
- Keep keys, tokens, logs, databases and populated screenshots out of issues, public assets and commits. Never regenerate an encryption key for existing encrypted records.

## 1. Review appearance and creator information — no provider calls

1. Switch English ↔ فارسی; confirm document direction, navigation, dialogs and wrapping. Authored prompts, identifiers and responses must not be translated.
2. Switch dark/light. Check readable navigation, body copy, forms, evidence tables and chart labels. Resize to mobile; the page should fit, with intentional horizontal scrolling confined to wide tables/code panes.
3. Open **About PULSE & the maker / دربارهٔ PULSE و سازنده** near the page footer. Check the creator profile, optional Star/Follow invitations and dismissible introduction. On Local, its boundary explains the configured backend, not a disconnected static demo.
4. Use Tab/Shift+Tab and Escape. Dialogs should retain focus and return it when closed. Star and Follow should take turns with a restrained scale emphasis; hovering/focusing either pauses the pair. Pause decorative motion from the toolbar or enable the OS reduced-motion preference; the scale, border, icon and sheen must respect it.
5. Inspect the [README](../README.md), six [safe static screenshots](assets/README.md) and [collaboration credits](../README.md#people-and-collaboration). Farhan is the creator/maintainer; Claude is the AI development collaborator. GitHub's automatic Contributors graph is based on actual commit attribution and is not modified through the README.

Ordinary profile/support links open external sites **only when clicked**; do not click them if you want to keep this review entirely local.

## 2. Inspect existing evidence — no provider calls

| Destination | Manual check | Honest missing-data behavior |
| --- | --- | --- |
| Overview | Counts and recent activity match your copied workspace | New workspaces are genuinely empty; unknown cost/latency stays unknown |
| Providers / Models | Existing configurations and exact model identifiers load; provider keys are never returned | No invented catalog or automatic registration; do not click Test connection during a no-provider review |
| Benchmark Lab | Existing suite/case names and authored content load; open/cancel the create and run forms | No launch occurs until explicit submission |
| Experiment history | Inspect successful and failed saved experiments; use Refresh only when needed | Original failures remain failures; if retrieval fails, the dialog exposes an explicit retry |
| Model DNA | Select an already measured model; inspect score, latency, observed-run count and category chart | No reference means no deterministic task score; lack of evidence is not zero |
| Response Diff | Choose a finished multi-model experiment, distinct models and submit comparison | Matching requires the same case, variant and repetition; unmatched evidence is reported, not invented |
| AI Autopsy | Select a stored run; inspect unchanged output/error and recommendation-only follow-up | Explanations are not confirmed causes; reading suggestions never launches a follow-up |
| Cost Optimizer | Explicitly rank a complete experiment; change a filter and verify stale rankings clear | Unknown cost is not free; cost-priority ranking excludes unknown-cost candidates and incomplete matrices are refused |
| Regression Monitor | Click its explicit history-read action | Missing comparable windows stay empty; a threshold change is descriptive, not statistical proof or background monitoring |
| Persian Benchmark | Inspect cases with declared Persian metadata and their stored outcomes | Changing interface language does not turn an English case into a Persian benchmark |
| Blind Arena | Reopen an existing review if present | Starting a review or voting writes a local review record, but does not call a provider; skip is no preference |
| Community | Read the publication boundary | Public feed/report publishing is not implemented |

The Diff/Optimizer POSTs compute over saved records and do not run inference. Starting/voting in Arena is a **local write**, so avoid those actions if you want an entirely read-only review. The application does not automatically repeat evidence queries on focus/reconnect or automatically execute suggestions.

## 3. Test local saves separately from paid execution

In a disposable workspace, you can save a test provider, register a model and create a suite with your own short case. Saving these records does **not** contact a provider. It changes the test database, so record what you added rather than mistaking it for earlier evidence. A syntactically valid dummy provider can test form/save behavior, but cannot establish successful connectivity or model execution.

- **Test connection** makes a real catalog request. A successful model list does not prove generation works or verify model identity.
- **Launch experiment** sends prompts to the configured provider and may incur charges, even for a short or failed call. For a deliberately approved diagnostic, use one model, one case, one repetition, a non-private prompt and a small output-token limit. This is not a guaranteed monetary cap.
- Select Standard or Streaming explicitly according to provider requirements; there is no automatic mode-changing retry. In this adapter, streaming usage/cost remains unknown and browser live-token rendering is not implemented.
- Refresh history to inspect the actual recorded result. Do not relaunch simply because the provider is slow; verify the existing experiment and provider billing first.

Do not close or restart the API during an active job. Local jobs run in that process; interrupted work is not automatically recovered. See the [execution/crash boundaries](ARCHITECTURE.md#execution-and-failure-boundaries).

## Why Docker, PostgreSQL and Redis exist

| Component | Its actual role in PULSE | Local alternative | What a no-service test cannot establish |
| --- | --- | --- | --- |
| **Docker / Compose** | Packages compatible services and starts the database, queue, migration job, API, worker and Nginx frontend with explicit networks/volumes/health checks | Run Python and Node directly | Current image builds, container permissions, startup ordering, proxy behavior and volume/network behavior |
| **PostgreSQL** | Relational database for persisted provider/model/suite/experiment/run/review records in Compose; more suitable for a separate API/worker and concurrent writes | SQLite: a local file database | PostgreSQL driver/type/JSON/transaction/constraint behavior, real PostgreSQL migrations and backup/restore |
| **Redis** | An experiment-ID **queue** between API and a separate execution worker; not the authoritative result store and not a response cache here | FastAPI background task inside the local API process | Real enqueue/dequeue, separate-worker database claims, queue connectivity and service/process failure behavior |

They are **not required for the normal local feature workflow**. They are required by the repository's current **Compose configuration**; removing a Compose service without changing the selected database/job mode breaks that topology. PostgreSQL does not itself add accounts/tenancy, and Redis persistence does not guarantee acknowledged delivery or automatic recovery. The present `BLPOP` queue has no ack/reclaim/automatic retry; [documented crash limitations](ARCHITECTURE.md#delivery-is-not-durable-exactly-once-processing) still apply.

**Can we test everything without them? No, not literally.** We can test the local feature path, deterministic rules, API validation, saved-evidence UI and controlled provider success/error/streaming scenarios. Current remote CI evidence separately includes disposable PostgreSQL migration and Compose/proxy startup checks; see the [revision-specific release record](VERIFICATION.md#connected-tools-access-recovery-and-readability-publication). Those checks do not certify queue crash recovery, production operation or every runtime combination. A mocked provider is also not proof of broad live-provider compatibility.

Keep both paths in the project: Local lowers the barrier to development and manual review; Compose provides a reproducible deployment option. Use a **disposable PostgreSQL database and queue** for the additional runtime checks, not an existing workspace. Docker installation on Windows may require virtualization/WSL and a restart; it is a separate machine change, not a prerequisite for reviewing today's UI. See [deployment](DEPLOYMENT.md), [actual verification results](VERIFICATION.md) and the [capability inventory](TEST_COVERAGE.md).
