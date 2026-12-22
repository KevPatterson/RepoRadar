export const PRODUCT_NAME = "RepoRadar";
export const PRODUCT_TAGLINE = "Observe what changes.";
export const STORAGE_PREFIX = "rr/v1";
export const DATA_SCHEMA_VERSION = 1;
export const INACTIVITY_DEFAULTS = { warningDays: 30, prolongedDays: 90 } as const;
export const REPOSITORY_EVENT_TYPES = ["commit", "release", "tag", "branch", "pull_request", "issue", "workflow_run", "security_alert", "repository_metadata"] as const;
export type RepositoryEventType = (typeof REPOSITORY_EVENT_TYPES)[number];
