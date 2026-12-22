# RepoRadar

**GitHub Project Intelligence** — *Observe what changes.*

RepoRadar is a privacy-first workspace for monitoring GitHub repositories, understanding project activity, and selectively sharing public collections.

## Project status

The project is in Phase 0: technical discovery and foundations. This branch provides the initial Next.js application, visual system, security primitives, and validation harnesses. GitHub authentication and live synchronization remain disabled until the GitHub App and platform contracts have been verified.

## Principles

- No database of any kind.
- Private, user-partitioned persistence through Vercel Blob only.
- GitHub access is read-only and limited to explicitly authorized repositories.
- Secrets remain server-side and are encrypted at rest before they are persisted.
- Public community pages are generated from explicitly published, sanitized projections.
- No fabricated repository activity or metrics.

## Stack

Next.js App Router, strict TypeScript, React, Tailwind CSS v4, GitHub App, GitHub REST API, private Vercel Blob, Vercel Schedules, Vitest, and Playwright.

## Local development

Requirements: Node.js 22.12 or newer and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

Playwright requires its Chromium browser. Install it with:

```bash
npx playwright install chromium
```

## Phase 0: platform verification

The private Blob adapter prefers Vercel OIDC credentials when the project is linked to a Blob store. For local development, connect the store to the Development environment and use `vercel env pull`; a scoped `BLOB_READ_WRITE_TOKEN` may be used outside Vercel when OIDC is unavailable.

After configuring the private store, run:

```bash
npm run verify:blob
```

The script creates and removes a unique object under `rr/v1/_phase0-verification/`. It exercises private create/read/list/delete, conditional overwrite, and competing writes using ETags. It must be run against a non-production test store. See [Phase 0 verification](docs/PHASE0-VERIFICATION.md).

Do not put real credentials in Git, CI logs, screenshots, or issue comments.

## Documentation

- `docs/ARCHITECTURE.md` — system boundaries and tenant isolation.
- `docs/DATA_MODEL.md` — object model and storage constraints.
- `docs/SECURITY.md` — security controls and threat boundaries.
- `docs/DESIGN_SYSTEM.md` — THE QUIET OBSERVATORY.
- `docs/DEPLOYMENT.md` — Vercel, GitHub App, and environment configuration.
- `docs/OPERATIONS.md` — operations, recovery, and observability.
- `docs/ROADMAP.md` — phase gates and acceptance criteria.
- `docs/PHASE0-VERIFICATION.md` — repeatable technical validation steps.
- `docs/adr/` — accepted architecture decisions and their validation status.

## Status

This repository is not production-ready until the Phase 0 validations, environment configuration, automated tests, and acceptance criteria in `docs/ROADMAP.md` are complete.
