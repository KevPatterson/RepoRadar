# Deployment gates

Connect the repository to Vercel, create a dedicated RepoRadar GitHub App and enable a private Vercel Blob store. Populate environment variables from .env.example in the Vercel project only.

Before enabling sign-in, decide callback, webhook and homepage URLs, account/repository permissions, subscribed events and user authorization settings. Validate each permission against endpoints actually used; begin read-only.

Verify Blob private access, read/write/list/delete, overwrite semantics, token scoping, concurrency behavior and restore procedure. The server-only storage adapter requires BLOB_READ_WRITE_TOKEN.

Use one or a few static global schedules with bounded batches. Re-check current plan quotas before launch; do not promise exact minute-level sync. Protect internal job routes with SCHEDULE_SECRET.

Release requires environment validation, typecheck, lint, unit/E2E tests, GitHub App flow verification, Blob isolation/recovery, security review, production build and preview deployment.
