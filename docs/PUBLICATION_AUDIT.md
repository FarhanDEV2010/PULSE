# Pre-publication credential review

## Scope and observed result

Before making the original `FarhanDEV2010/PULSE` repository public, the following were inspected while it was still private:

- Full non-shallow Git history: commits `7b88e2a119dc83deba2935cd2fbd8d826174e9b8` and `756dae7b2a78b066fb144ec1813e5590687226dc`, all refs/reflogs, remote branches/tags and unreachable objects.
- One remote branch (`main`), no tags, no pull requests, no releases, 77 tracked files, and 79 unique blobs including an unreachable local blob.
- Both GitHub Actions runs (`48293627564` and `48300588956`), all available attempts: 20 log files, 4,605 lines total.
- No Actions artifacts, repository secrets/variables, deployment environments or webhooks existed. Default workflow-token permissions were read-only and workflow PR approval was disabled.
- Three dependency-cache keys came from official setup-python/setup-node pip/npm caches. Workflow paths were reviewed: no workspace, `.env`, keys, or databases were cached. GitHub's cache API does not expose a direct download of their payloads; cache payloads were not independently scanned.

Gitleaks **8.30.1** was downloaded from its official release outside the repository and verified against the release SHA-256 checksum list. The current files, complete history (`--all --reflog --full-history`), all blob contents and downloaded Actions logs/settings were scanned using default rules with **100% redaction** and no inline allow comments honored. **No Gitleaks finding or real credential was detected.** Additional pattern checks and exact in-memory comparisons against known local encryption/GitHub/environment credentials found no matches in history or logs. Values were not printed or committed.

Credential-like source literals were reviewed as test fixtures, placeholders or isolated disposable-CI database configuration, not production credentials. No `.env`, real database file, private key or `.secret_key` was present in a committed tree. The empty `.env.example` secret fields were checked. Existing local data/key files remained ignored and were not modified; file hashes were retained privately for a later preservation check.

The optional fork-PR-contributor approval policy endpoint returned `422 Validation Failed` on the private repository; this did not prevent reading files, refs, logs, artifacts or the actual workflow permissions. No policy, budget or subscription was changed as a workaround.

## Limits and operator responsibility

This is a credential-exposure review of the material available at that point, **not** a penetration test, a dependency audit or proof that no unknown secret can exist. Automated pattern scanning can miss unrecognized values. No live credential validation against inference providers was performed. Commit author metadata, source and license are intentionally public after the owner's explicit authorization.

No credential was revoked, removed from history or silently rewritten. A genuine finding must stop publication and be reported by commit/path without its value; revoke/rotate with the owner before considering a separately approved history cleanup. Every new artifact, log and commit still needs review. See [SECURITY.md](SECURITY.md).

## Later source and Pages releases

This document preserves the **original pre-publication** review, not a timeless audit of every revision. Subsequent release-specific history, known-private-value, workflow-log and actual uploaded/public artifact checks are recorded in [VERIFICATION.md](VERIFICATION.md#connected-tools-access-recovery-and-readability-publication), with their exact source SHA, scope and observed results. Private workspaces, keys, raw audit logs and local browser helpers remain ignored and are not publication assets. Successful container startup, static publication and a bounded credential scan are distinct evidence; none certifies production security or unknown-secret absence.
