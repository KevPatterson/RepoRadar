# Architecture

## Runtime

Next.js App Router hosts the public landing/Discover pages, private workspace, server routes and GitHub webhook receiver. All private routes derive the tenant ID from the signed session; browser inputs never choose a tenant path.

## Data flow

GitHub OAuth establishes a RepoRadar UUID and an encrypted user connection. The GitHub App installation grants repository-scoped access. RepoRadar stores each tracked repository in a private per-user Blob namespace, captures events through signed webhooks and scheduled/manual reconciliation, and exposes only curated views to the workspace.

Public pages read allowlisted projections stored under a separate public-projection namespace. They do not query the private profile or repository document at request time.

## Persistence

Vercel Blob is used as a document store. Individual writes use ETag conditional updates. Blob is not a transactional database; operations spanning multiple documents require idempotency, retries and reconciliation. The design intentionally avoids a client-side authoritative store.

## Provider seam

`SourceProvider` describes the common shape for a future provider adapter. Only GitHub is connected today. GitLab and Bitbucket remain evaluation work until authorization, webhooks, permissions, rate limits and isolation can be verified.

## Scheduled work

`/api/cron/reconcile` is invoked by Vercel Cron. A private lease and cursor prevent overlapping runs and spread work across user tenants. Manual sync is separately authenticated to the current user.

## Security boundaries

- Signed HttpOnly session cookie + server-side sessionVersion check.
- AES-GCM encryption of OAuth and external-notification credentials.
- Per-installation tokens requested with module-specific read permissions.
- Raw-body HMAC verification and delivery ID deduplication for GitHub webhooks.
- No public read path to private Blob documents.
- Public projections omit internal RepoRadar tenant IDs and allowlist visible fields.
