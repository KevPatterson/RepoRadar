# Phase 0 verification runbook

A passing unit test is not evidence that a GitHub or Vercel integration works. Keep automated checks and account-backed integration tests separate.

## Application foundation

Use Node.js 22.12 or newer from a clean checkout:

```bash
npm install
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

The GitHub Actions workflow runs these checks on pull requests and pushes to the implementation branches. Review the generated lockfile before accepting a release; do not claim reproducibility from an uncommitted or unreviewed dependency resolution.

## Private Vercel Blob prototype

Use a dedicated non-production private Blob store. When deployed on Vercel, connect that store to the project and environment so the SDK can use its automatically managed OIDC token and `BLOB_STORE_ID`. Outside Vercel/OIDC, use a narrowly scoped `BLOB_READ_WRITE_TOKEN` held only in the local environment. Never commit credentials.

Run:

```bash
npm run verify:blob
```

The script creates a unique object under `rr/v1/_phase0-verification/`, reads it privately with cache disabled, lists its prefix, races two conditional overwrites against one ETag, proves that the stale ETag is rejected, then deletes the object in a `finally` block.

A successful run validates this store and SDK configuration for the tested one-object operations. It does not prove multi-object transactions, global serialization, or every recovery scenario. Record date, SDK version, environment, sanitized output and limitations. Run only against a test store.

## GitHub App

Register a dedicated test GitHub App. Start with read-only permissions and only those endpoints needed by the current scope. Test one personal repository and one organization-owned repository:

- Authorization and anti-CSRF `state` round trip.
- Installation and uninstallation lifecycle.
- Repository selection and changes to selected repositories.
- Repository metadata, latest commits and published releases.
- Pagination, inaccessible/deleted repositories, and rate-limit headers.
- Endpoint-by-endpoint token type and permission requirements.

For every endpoint record HTTP method, endpoint, token type, required permission, visibility tested, relevant status codes and observed rate limits. A successful repository listing does not validate the permissions for commits or releases.

This foundation deliberately does not enable sign-in or store real credentials until the App has been registered and the tests above have been completed.

## Webhooks

Unit tests cover valid SHA-256 signatures, a body altered after signing, missing signature/secret, malformed digests and unsupported signature schemes. A live App delivery is still required to validate the configured secret, raw-body handling, delivery IDs, retries and persisted deduplication before enabling a webhook receiver.

## Vercel Schedules

Confirm the actual Vercel team plan and current Schedules restrictions in the account and official documentation during testing. Record plan, environment, minimum frequency, timing jitter, monthly execution limits, function duration, retry behavior and observed overlap/duplication. Do not infer a working schedule from a local config file.

## Vercel account snapshot — 2026-12-21

The connected Vercel team context reports the Hobby plan. RepoRadar is not currently listed among that team's Git-linked projects, so no project-backed schedule test or deployment inspection is possible yet.

The current Vercel Schedules CLI documentation states that on Hobby, recurring cron schedules can run at most once every 15 minutes; the jitter option must be omitted or set to 15 minutes. The `vercel schedules create` command also requires a queue topic. See:

- https://vercel.com/docs/cli/schedules
- https://vercel.com/docs/schedules/migrate-from-cron-jobs

This is a documented plan constraint, not proof that a RepoRadar schedule has been provisioned or executed. Exact monthly execution allowances, deployed function limits, queue/topic behavior for the intended design, and actual execution/retry behavior remain unverified. Confirm whether the approved architecture is using the current Schedules/Queues workflow rather than the legacy Cron Jobs configuration before adding a production schedule.

## Phase 0 exit evidence

Phase 0 is complete only when there is reproducible evidence for app checks, private Blob operations and conditional-write behavior, GitHub App authorization/permissions, live webhook delivery/idempotency, and Schedules limits. Keep failed tests and platform constraints in the record. Do not replace them with assumptions.
