# RepoRadar roadmap

This roadmap follows the approved master plan. A phase is not complete merely because its UI exists or the project compiles. Checkboxes indicate code/configuration committed to this branch; they do not imply that platform-backed tests have passed.

## Phase 0 — Technical discovery and foundations

- [x] Initialize the empty GitHub repository.
- [x] Add the Next.js App Router entry points and strict TypeScript configuration.
- [x] Add the initial THE QUIET OBSERVATORY visual foundation.
- [x] Add environment schema and a server-only private Blob adapter.
- [x] Add lint, formatting, unit-test, browser-test and CI configuration.
- [x] Add unit coverage for repository validation, safe Blob paths, dependency manifest parsing, safe HTTP error mapping, event identifiers, preference validation, project badges and GitHub webhook HMAC verification.
- [x] Add a repeatable private Blob verification script and Phase 0 runbook.
- [ ] Run dependency installation, lint, typecheck, unit tests, browser tests and production build in a real runtime.
- [ ] Generate, review and commit a reproducible dependency lockfile.
- [ ] Verify private Blob create/read/overwrite/list/delete, private access and conditional-write behavior against a dedicated test store.
- [ ] Test partial-failure cleanup, export/restore and recovery behavior against the selected storage setup.
- [ ] Register a test GitHub App and validate authorization, installation, repository selection and metadata for personal and organization accounts.
- [ ] Verify exact token types and permissions for repository metadata, commits and published releases.
- [ ] Validate a live webhook delivery, raw-body HMAC, delivery deduplication and retries.
- [ ] Validate Vercel Schedules limits, timing and function limits for the actual target plan.
- [ ] Record observed results, failures and limitations in ADRs and the verification record.

**Exit gate:** no assumptions about authentication, Blob concurrency/recovery, webhook delivery or schedule quotas remain undocumented. Do not start Phase 1 until this gate is satisfied.

## Phase 1 — RepoRadar Core

Code committed on the feature branch; platform-backed validation is still pending (see Phase 0 gate).

- [x] GitHub App user authentication with state/CSRF protection.
- [x] Secure sessions and user identity mapping.
- [x] Installation and repository import/selection.
- [x] Private per-user storage and encrypted credentials.
- [x] Repository table with real metadata.
- [x] Latest commit and published release; tags distinct from releases.
- [x] Manual sync and idempotent change detection.
- [x] Unified activity timeline and filters.
- [x] Scheduled reconciliation worker.
- [x] Essential settings, disconnect, account deletion and export.
- [ ] Multi-user isolation and recovery tests.

## Phase 2 — Advanced monitoring

Pull Requests, Issues, Actions, checks, GitHub security alerts, internal notifications, per-repository rules, webhooks, initial analytics, private collections, favorites, labels and recovery improvements.

Implemented in code: monitoring modules with per-module availability, signed webhooks with dedupe, per-repository tags/notes/mutes, analytics and private collections. Pending: real permission and rate-limit validation against a GitHub App.

## Phase 3 — Community

Discover, optional public profiles, public collections, public project pages, sanitized previews, unpublish controls, README badges, moderation and anti-spam.

Implemented in code: allowlist public projections, discover and public pages, SVG badges, report rate limit and moderation queue restricted to configured GitHub IDs. Pending: two-account non-disclosure checks and moderation flow validation with real data.

## Phase 4 — Intelligence and expansion

Opt-in AI summaries with evidence links, advanced comparisons, maintenance heuristics, dependency tracking, external notifications, public API, CLI, and evaluation of GitLab/Bitbucket.

Implemented in code: sanitized ref comparison, maintenance heuristic from `pushed_at`, static manifest inventory, opt-in AI summaries with evidence links, encrypted Discord/Telegram integrations, public API v1 and CLI. Pending: live provider delivery tests; GitLab/Bitbucket remain evaluation seams only.

## Release rule

Do not expose an unfinished module as available. Every shipped module needs real data, loading/empty/error/partial states, server authorization, responsive behavior, automated tests and documentation.
