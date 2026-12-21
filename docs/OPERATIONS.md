# Operations

## Sync behavior

A first successful sync captures a baseline and does not generate a "new commit/release" event for history that existed before RepoRadar began observing. Subsequent manual or scheduled sync can detect latest commit/release/tag changes. GitHub webhooks are the primary low-latency event source for supported activity.

## Backoff and coverage

Rate limiting, forbidden access, missing resources and upstream errors are distinct statuses. A permission failure means "not available", not "zero alerts". Cron execution is bounded and cursor-based; monitor run durations and Blob listing volume.

## Incident response

If a secret is exposed, revoke it at its provider and rotate the matching environment variable. Rotating `TOKEN_ENCRYPTION_KEY` requires a migration that decrypts and re-encrypts each persisted secret. Do not replace it blindly.

## Data export and deletion

Export is generated from the authenticated tenant and omits encrypted credentials. Account deletion attempts GitHub token revocation, removes public projections owned by the account and deletes the private tenant namespace. Revocation failure is reported separately and must be followed up in GitHub.

## Monitoring limits

The public community and moderation flows are built on Blob documents, not transactional queues or a high-throughput moderation service. Monitor object counts and adjust retention/rate limits before opening the service broadly.
