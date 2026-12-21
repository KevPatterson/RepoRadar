# ADR 0002: GitHub App as the integration model

- Status: Accepted; endpoint permissions and OAuth flow validation pending.
- Context: Users need granular repository selection and read-only monitoring.
- Decision: Use a GitHub App with user authorization and installation access where the endpoint supports it. Request read-only permissions only for enabled features.
- Consequences: Token types, refresh/expiry, callback validation, installation lifecycle, organization policies and endpoint-specific permissions must be verified against current GitHub documentation.
