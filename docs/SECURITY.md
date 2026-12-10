# Security model and operator responsibilities

## Trust boundary

PULSE is a single-workspace tool for trusted operators. A configured `PULSE_ADMIN_TOKEN` gates `/api/v1` reads and writes except health and CORS preflight. Production settings refuse startup without this token and a Fernet encryption key. The token is a **shared bearer secret**, not user authentication: there are no accounts, roles, per-record permissions, tenant isolation, expiring sessions, MFA, or audit-attributed actions.

Token holders can configure outbound provider endpoints, initiate billable requests and read stored prompts/responses. Protect the workspace accordingly. API schema/docs and health are not protected; docs list API structure, not private records. Do not expose the service as public or untrusted-user SaaS.

## Secrets

- Provider keys are encrypted with Fernet before database storage and excluded from API response schemas and execution snapshots. They are decrypted in the server/worker for configured provider requests.
- The encryption key is shared across processes and must remain available for encrypted records and backup recovery. Local fallback `.secret_key` files are a development convenience, not a production secret store.
- `setup_env.py` never overwrites `.env` and preserves an unambiguous existing local/environment key. It does not migrate ciphertext or implement key rotation. For custom paths, explicitly select the original key.
- Provider key creation is available; rotation/revocation/deletion/re-encryption APIs are **not** implemented. Revoke leaked provider credentials at the provider and arrange a reviewed migration/update.
- Changing `PULSE_ADMIN_TOKEN` and restarting API/worker replaces the shared gate. No simultaneous old/new token grace period or session inventory is provided.
- `.env`, databases, key files, build artifacts and backups are excluded by ignore/build-context rules. These are preventative defaults, not secret scanning; inspect files before publishing. No secrets belong in `VITE_*`, image build arguments, URLs, CLI arguments, screenshots or issue reports.
- Container environment variables and host files remain visible to administrators with Docker/host access. Use appropriate host ACLs and secret-management controls.

The browser **must submit** a provider key when an operator adds it; it uses a password input and does not persist it to browser storage. This is not a claim that secrets never touch the browser. The API never returns the saved provider credential. Workspace access tokens are stored only in module memory, cleared on reload, and query caches are cleared when access changes. They remain exposed to a compromised page/XSS, browser extensions and local debugging tools.

## Network and outbound requests

The GitHub Pages target is a separate public **frontend-only demo**, not an API deployment. It ignores `.env`/`VITE_*` build inputs, refuses API transport, does not render credential forms and does not save workspace data. Local/Compose builds still use the backend security model below. Public source/compiled assets are downloadable; never add a secret to either. See [PAGES.md](PAGES.md).

Compose exposes frontend HTTP only on `127.0.0.1`; PostgreSQL, Redis, API and worker publish no host ports. Provider HTTP clients, frontend requests and CLI refuse redirects to avoid forwarding credentials to a redirect destination. Redirect refusal is **not** a full outbound/SSRF policy.

Provider URLs accept HTTP(S) with no userinfo/query/fragment. Private/loopback destinations and DNS resolution are **not filtered**, intentionally allowing local gateways. A token holder can target internal networks from API/worker. For any untrusted operator, impose an endpoint allowlist, DNS/egress filtering, metadata-service restrictions and a stronger authorization boundary before use. This is not implemented by CORS or the internal data network.

Use HTTPS for remote browser/API/provider traffic. HTTP is allowed for local development but does not protect credentials in transit. Default Compose has no TLS certificates, HSTS policy, external identity proxy or provider certificate pinning. Redis has no password/TLS in this local internal-network topology; do not expose it.

CORS allows explicit configured origins and a custom token header, with no cookies/credentialed requests. CORS is browser policy, not authentication or network access control. Review origins, reverse-proxy trust and CSRF/XSS risks for your topology. The bundled API limiter is in-memory, per-process/IP; replicas and proxies alter its behavior. It is not distributed abuse protection or a spend quota. Run-count/time limits also do not cap provider billing.

## Data and logs

Only provider credentials are application-encrypted. Prompts, references, responses, identifiers, prices, votes and snapshots are stored as ordinary database content and returned to authorized workspace clients. Use disk/database/backup encryption, private backups and least-privilege access appropriate to your data. Remote providers receive submitted prompts under their own policies. Never assume PULSE sanitizes proprietary or personal information for you.

Validation errors omit Pydantic input/context fields to avoid echoing a submitted key. Provider HTTP diagnostics retain status plus only fixed allowlisted `type`, `code` and `param` literals from error JSON up to 16 KiB; arbitrary messages, bodies, URLs and headers are not included. Unknown token values are dropped, not heuristically redacted. Streaming error-body collection stops at that diagnostic bound. Application/provider errors are sanitized; proxy access logging and documented production Uvicorn access logging are disabled. This is not a comprehensive audit/DLP guarantee: host, database, external proxy, debug tooling and deployment failure logs may still contain sensitive data. Do not enable HTTP wire/body logging with real credentials.

JSON/CSV exports include **raw evidence**, potentially including provider output that resembles spreadsheet formulas. CSV is not formula-neutralized; import fields as text or use a reviewed safe transformation before opening in spreadsheets. PDF is a basic summary and not a redaction tool. No automatic retention/deletion, export audit trail, sensitive-field sanitizer, or public publishing/moderation workflow is implemented. `is_public` metadata alone neither publishes nor sanitizes a suite.

Blind Arena hides identity fields in its pre-vote payload, but this is not evaluator isolation: a workspace token can access other result endpoints and output can identify its model. Use it as a presentation aid, not an adversarial blinding guarantee.

## Before broader deployment

Add or separately enforce real identity/RBAC/tenancy where required, TLS and trusted proxy policy, outbound endpoint controls, distributed quotas and spending limits, key lifecycle management, accountable audit logging, backup/restore/retention policy, acknowledged queue recovery, dependency/image monitoring, and a provider-specific live-test matrix. No penetration test, live-provider certification, or security audit is claimed by the current automated tests.
