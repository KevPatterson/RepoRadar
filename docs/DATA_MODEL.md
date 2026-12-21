# Data model

All paths are rooted below `rr/v1`.

## Private tenant documents

- `users/{userId}/profile.json`: RepoRadar UUID, GitHub identity snapshot and session version.
- `users/{userId}/github-connections/{connectionId}.json`: encrypted OAuth access/refresh token and expiration timestamps.
- `users/{userId}/repositories/{repositoryId}.json`: tracked metadata, owner, installation ID, user labels/preferences and sync cursors.
- `users/{userId}/events/{year}/{month}/{eventId}.json`: immutable source event plus read/saved flags.
- `users/{userId}/collections/{collectionId}.json`: private named grouping of owned repository IDs.
- `users/{userId}/preferences.json`: timezone, notification preferences and AI consent.
- `users/{userId}/notifications/integrations.json`: encrypted Discord and Telegram credentials.
- `users/{userId}/ai-summaries/{repositoryId}.json`: opt-in summaries with model label, timestamp and source links.

## System indexes

- `identity-index/{sha256(githubUserId)}.json`: maps stable GitHub identity to an opaque RepoRadar UUID.
- `installation-index/{installationId}.json`: user IDs associated with a GitHub App installation.
- `webhook-deliveries/{deliveryId}.json`: delivery processing lease and dedupe status.
- `system/reconcile-*.json`: scheduled reconciliation lock and cursor.

## Public projections

- `public-projections/projects/{publicId}.json`
- `public-projections/collections/{publicId}.json`
- `public-projections/profiles/{publicId}.json`

Public documents are copies constructed from a small allowlist. They never contain private tenant IDs, OAuth credentials, user notes, favorites, muted event types or private repository metadata.

## Moderation

Moderation reports and daily pseudonymous rate-limit records are kept outside tenant namespaces. The report queue is readable only by numeric GitHub user IDs configured in `MODERATOR_GITHUB_IDS`.
