# Operations

Track sync success/failure/partial counts, duration, GitHub API requests and rate-limit remaining, webhook accepted/duplicate/rejected counts, Blob errors/conflicts, schedule runs and batch progress. Never log credentials or private payloads.

Use bounded batches ordered by priority and next-eligible time. Persist progress/cursors. A failure for one repository must not abort the whole batch. Retry transient failures with exponential backoff and jitter; do not retry authorization or validation failures indefinitely.

Keep immutable events, versioned snapshots and export support. Test restoring a user export and reconciling it with GitHub. Document behavior for partially completed writes and stale indexes.

Support tooling must not expose user tokens or routinely expose private repository contents. Disconnecting GitHub must revoke/delete credentials, invalidate sessions, and stop scheduled processing for that connection.
