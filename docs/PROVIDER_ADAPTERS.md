# Provider adapters

GitHub is the only provider fully connected to authentication, installations, sync, webhooks, monitoring and security queries. `SourceProvider` establishes the seam for future adapters; it does not mean GitLab or Bitbucket are integrated.

## GitLab evaluation

Validate OAuth lifecycle, group/project memberships, least-privilege scopes, project access tokens, webhook signatures/delivery identifiers, merge-request/issue/pipeline/security parity, pagination, rate limits and revocation. Private project ownership must remain tenant-scoped.

## Bitbucket evaluation

Validate OAuth 2.0 scopes, workspace and repository permissions, webhook verification, pull requests, issues, Pipelines, security reporting, pagination, quotas and token refresh.

## Acceptance before enabling a provider

Identity, permissions, token lifecycle, rate-limit behavior, event ordering/deduplication, webhook validation, error taxonomy and private-data isolation need provider-specific automated and live tests. Do not infer compatibility from repository names or URL shape.
