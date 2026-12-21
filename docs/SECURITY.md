# Security

See [Security model — Fases 1–4](SECURITY_PHASES_1_4.md) and [Deployment checklist](DEPLOYMENT_PHASES_1_4.md).

Security requirements: least-privilege GitHub App permissions; tenant ID derived only from verified session; private Blob paths validated; token/secret encryption at rest; webhook HMAC over raw request bytes; idempotent delivery processing; same-origin enforcement for state changes; public projections built from allowlists; moderation authorization via configured GitHub IDs.

This implementation is not an independent security certification. Perform dependency, application, privacy and external-integration testing before production rollout.
