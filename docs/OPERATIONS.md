# Operations

## Sync behavior

A first successful sync captures a baseline and does not generate a "new commit/release" event for history that existed before RepoRadar began observing. Subsequent manual or scheduled sync can detect latest commit/release/tag changes. GitHub webhooks are the primary low-latency event source for supported activity.

Manual sync processes at most 10 tracked repositories per request. Scheduled reconciliation processes at most 5 repositories per run (up to 2 per user), uses a cursor persisted with ETag retries and a temporary lock to avoid overlapping runs.

## Backoff and coverage

Rate limiting, forbidden access, missing resources and upstream errors are distinct statuses. A permission failure means "not available", not "zero alerts". Cron execution is bounded and cursor-based; monitor run durations and Blob listing volume. Monitoring queries at most 10 repositories per module, in parallel, and reports coverage and truncation explicitly.

## Incident response

If a secret is exposed, revoke it at its provider and rotate the matching environment variable. Rotating `TOKEN_ENCRYPTION_KEY` requires a migration that decrypts and re-encrypts each persisted secret. Do not replace it blindly. Rotating `SESSION_SECRET` invalidates existing sessions.

## Data export and deletion

Export (`GET /api/export`) is generated from the authenticated tenant and omits encrypted credentials. Account deletion (`POST /api/account/delete`) attempts GitHub token revocation, unlinks installation indexes, removes public projections owned by the account, deletes identity/user indexes and the private tenant namespace, increments session state and clears the cookie. Revocation failure is reported separately by `/api/github/disconnect` and must be followed up in GitHub.

## Public content withdrawal

Public API, public pages and SVG badges use `Cache-Control: no-store`, so unpublishing or account deletion is effective without waiting for a shared cache to expire. Re-check CDN behaviour after deployment.

## Monitoring limits

The public community and moderation flows are built on Blob documents, not transactional queues or a high-throughput moderation service. Monitor object counts and adjust retention/rate limits before opening the service broadly. Listing activity events scans the tenant prefix; keep per-user event volume bounded.
