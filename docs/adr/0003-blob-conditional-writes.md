# ADR 0003: Conditional writes for mutable Blob objects

- Status: Adopted in the storage adapter; validation against the project's private test store is pending.
- Context: RepoRadar must persist user-partitioned objects without a database. Concurrent writers must not silently replace newer snapshots.
- Decision: Create-only writes are used for new objects. A mutable object is read with its current ETag and overwritten with the Blob SDK's `ifMatch` condition. A stale ETag is treated as a conflict that must be re-read and reconciled. Vercel OIDC is preferred on Vercel; a scoped static read/write token is a fallback only where OIDC is unavailable.
- Consequences: The condition protects one object at a time. It is not a transaction, multi-object lock, tenant-isolation mechanism, or general queue. The integration test must confirm the behavior against the dedicated private store before Phase 0 can exit.
