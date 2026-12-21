# Architecture and constraints

## Stack

Next.js App Router, strict TypeScript, React, Tailwind CSS, GitHub App, GitHub REST API, private Vercel Blob, Vercel Schedules, Vitest and Playwright.

## System boundaries

- Web: Next.js App Router and React UI.
- Domain: typed repository, event, collection and user models.
- Integrations: GitHub App and REST API behind server-only adapters.
- Persistence: private Vercel Blob objects only. No database, browser persistence, or shared global mutable JSON file.
- Jobs: a small number of global Schedules invoking bounded batch workers.
- Public data: separate sanitized projections; private source documents are never served publicly.

## Tenant isolation

Resolve internal random userId from authenticated server session. Build Blob paths on the server from that identity. Never accept a client-supplied Blob pathname or trust a repository slug as authorization. Check ownership on every read and mutation. Path validation is defense in depth; it is not a substitute for session-bound resource authorization.

## Suggested object layout

```text
rr/v1/identity-index/<hashed-github-id>.json
rr/v1/users/<userId>/{profile,preferences}.json
rr/v1/users/<userId>/github-connections/<connectionId>.json
rr/v1/users/<userId>/installations/<installationId>.json
rr/v1/users/<userId>/repositories/<repoKey>/{config,snapshot}.json
rr/v1/users/<userId>/events/<yyyy>/<mm>/<eventId>.json
rr/v1/public-projections/{profiles,collections,projects}/<publicId>.json
```

## Consistency model

Blob is object storage, not a transactional database. Prefer immutable event objects, small versioned snapshots, deterministic idempotency keys, bounded indexes and explicit reconciliation.

For an individual mutable object, read its current ETag and use a conditional overwrite (`ifMatch`) against that exact ETag. A stale writer must be rejected rather than silently replacing a newer snapshot. Object creation should avoid accidental overwrite. This provides per-object optimistic concurrency only: it does not provide multi-object transactions, cross-user locking, or a global serializable queue.

Keep writes idempotent, bound each worker batch, and design recovery for partial completion. If a tested storage operation does not offer the required guarantee, document that limitation and serialize/repair the affected work rather than assuming database semantics.

## GitHub integration

Use GitHub App permissions at minimum required level. Use user access tokens and installation tokens only for endpoints where current GitHub documentation specifies them. Store token material encrypted, server-side, and redact logs. REST first; GraphQL only where measurable benefit exists.
