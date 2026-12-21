# Data model and storage

Every persisted JSON document carries a schema version and timestamps where applicable. Validate documents with Zod at read/write boundaries.

## Identity

- Internal userId: random UUID, immutable.
- GitHub identity: stable numeric GitHub user ID, not login.
- One primary connection in v1; model permits additional connections later.

## Repository identity

Use GitHub's stable repository ID as the durable key. Store current owner/name as mutable display metadata. Track visibility and installation/connection ownership separately.

## Events

Events are append-only and idempotent. Include source (webhook or polling), source event/delivery ID, repository ID, event type, occurred/observed timestamps and canonical GitHub URL when available. Never equate a tag with a published release.

## Storage constraints

Private Blob only for private workspace documents. Public projection objects contain only fields explicitly approved for publication. No private object may be exposed by a public route. No arbitrary pathname accepted from the browser. Avoid unbounded JSON arrays and global mutable indexes. Provide export and tested restore procedures before public launch.

For mutable snapshots, persist revision metadata and use the current Blob ETag for conditional updates. Immutable event records should use deterministic idempotency keys and creation-only semantics. A failed conditional write must be re-read and reconciled, not retried unconditionally. ETag conditions apply to one object at a time and do not make a group of Blob operations transactional.

Exact retention remains a pre-production decision; 90 days for detailed events is only a proposal from the master plan.
