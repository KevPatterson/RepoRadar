# Security requirements

- Deny by default; least privilege.
- OAuth state validation and CSRF protection.
- Secure, HttpOnly session cookies; GitHub tokens never belong in cookies or browser code.
- Server-side authorization for every user-owned resource.
- Authenticated encryption (AES-256-GCM or reviewed equivalent) for tokens, with key versioning and rotation.
- Webhook HMAC SHA-256 verification over raw request body using constant-time comparison.
- Deduplicate webhook deliveries.
- Validate external input and GitHub response shapes.
- Protect against IDOR, SSRF, open redirects and manipulated storage paths.
- Rate limit public and mutation endpoints.
- Redact tokens, authorization headers, webhook bodies and private repository content from logs.
- Separate public projections from private documents.

Request read-only GitHub permissions only. Validate endpoint-specific requirements against current GitHub documentation before registering the production App.

RepoRadar displays security alerts GitHub exposes to the authorized App. It does not independently scan source code or certify repository security.
