# ADR 0001: Object storage without a database

- Status: Accepted as product constraint; implementation validation pending.
- Context: RepoRadar must not use a database of any kind.
- Decision: Use private Vercel Blob as the only application persistence layer. Partition objects by internal user ID and resource. Prefer immutable events and small versioned snapshots.
- Consequences: No relational queries or multi-object transactions. Concurrency, indexing, recovery, retention and community discovery need explicit design and load testing. Never imply database-like guarantees.
