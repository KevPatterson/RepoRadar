# RepoRadar roadmap

This roadmap follows the approved master plan. A phase is not complete merely because its UI exists or the project compiles.

## Phase 0 — Technical discovery and foundations

- [x] Initialize empty GitHub repository.
- [x] Establish Next.js App Router + strict TypeScript scaffold.
- [x] Add initial THE QUIET OBSERVATORY visual foundation.
- [x] Add environment schema and server-only Blob adapter boundary.
- [ ] Run lint, typecheck, unit tests and production build in a real runtime.
- [ ] Verify private Blob create/read/overwrite/list/delete and concurrency behavior.
- [ ] Register test GitHub App and validate authorization, installation, repository selection and permissions.
- [ ] Validate webhook HMAC and delivery deduplication.
- [ ] Validate Vercel Schedules limits for the target plan.
- [ ] Record verified outcomes and limitations in ADRs.

**Exit gate:** no assumptions about authentication, Blob concurrency, webhook delivery or schedule quotas remain undocumented.

## Phase 1 — RepoRadar Core

- [ ] GitHub App user authentication with state/CSRF protection.
- [ ] Secure sessions and user identity mapping.
- [ ] Installation and repository import/selection.
- [ ] Private per-user storage and encrypted credentials.
- [ ] Repository table with real metadata.
- [ ] Latest commit and published release; tags distinct from releases.
- [ ] Manual sync and idempotent change detection.
- [ ] Unified activity timeline and filters.
- [ ] Scheduled reconciliation worker.
- [ ] Essential settings, disconnect, account deletion and export.
- [ ] Multi-user isolation and recovery tests.

## Phase 2 — Advanced monitoring

Pull Requests, Issues, Actions, checks, GitHub security alerts, internal notifications, per-repository rules, webhooks, initial analytics, private collections, favorites, labels and recovery improvements.

## Phase 3 — Community

Discover, optional public profiles, public collections, public project pages, sanitized previews, unpublish controls, README badges, moderation and anti-spam.

## Phase 4 — Intelligence and expansion

Opt-in AI summaries with evidence links, advanced comparisons, maintenance heuristics, dependency tracking, external notifications, public API, CLI, and evaluation of GitLab/Bitbucket.

## Release rule

Do not expose an unfinished module as available. Every shipped module needs real data, loading/empty/error/partial states, server authorization, responsive behavior, automated tests and documentation.
