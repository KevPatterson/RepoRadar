# Deployment gates

Connect the repository to Vercel and create a dedicated RepoRadar GitHub App plus a private Vercel Blob store. Populate project environment variables from `.env.example`; never store production credentials in Git.

## Vercel Blob credentials

On Vercel, connect the private Blob store to the RepoRadar project and the required environment(s). The SDK should use the automatically managed Vercel OIDC token together with `BLOB_STORE_ID`; do not pass a static token explicitly when OIDC is intended.

For local development, use `vercel dev` or pull the linked Development environment with the Vercel CLI so the OIDC context is available. Outside Vercel/OIDC, a narrowly scoped `BLOB_READ_WRITE_TOKEN` may be used as a fallback and must remain local/server-side. Never commit it or expose it to client bundles.

Use a dedicated non-production store for `npm run verify:blob`. Validate private create/read/list/delete, conditional writes with ETags, stale-write rejection, cleanup and recovery. Conditional writes protect an individual object; they do not create multi-object transactions.

## GitHub App

Before enabling sign-in, decide callback, webhook and homepage URLs, account/repository permissions, subscribed events and user authorization settings. Validate each permission against endpoints actually used; begin read-only. Test personal and organization-owned repositories and record the token type and permission for every endpoint.

## Schedules

Use one or a few static global schedules with bounded batches. Re-check current plan quotas and function limits before launch; do not promise exact minute-level sync. Protect internal job routes with `SCHEDULE_SECRET`. No production worker or schedule is enabled in the Phase 0 foundation.

## Release gates

Release requires environment validation, typecheck, lint, unit/E2E tests, GitHub App flow verification, Blob isolation/recovery, webhook verification and deduplication, Schedules validation, security review, production build and preview deployment.
