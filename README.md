# RepoRadar

**GitHub Project Intelligence** — *Observe what changes.*

RepoRadar is a privacy-first workspace for monitoring GitHub repositories, understanding project activity, and selectively sharing public collections.

## Project status

The repository is being bootstrapped according to the approved implementation plan. The first delivery establishes the application foundation, design system, architecture records, and validation gates. GitHub App credentials and Vercel Blob configuration must be supplied by the project owner before authenticated synchronization can operate.

## Principles

- No database of any kind.
- Private, user-partitioned persistence through Vercel Blob only.
- GitHub access is read-only and limited to explicitly authorized repositories.
- Secrets remain server-side and are encrypted at rest.
- Public community pages are generated from explicitly published, sanitized projections.
- No fabricated repository activity or metrics.

## Planned stack

Next.js App Router, TypeScript strict mode, React, Tailwind CSS, GitHub App, Vercel Blob, Vercel Schedules, Vitest, and Playwright.

See `docs/` for architecture, security, data model, design system, deployment, operations, and roadmap documentation.

## Status

This repository is not production-ready until the technical validations, environment configuration, automated tests, and acceptance criteria in `docs/ROADMAP.md` are complete.
