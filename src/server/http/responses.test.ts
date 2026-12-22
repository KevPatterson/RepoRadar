import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GitHubApiError } from "@/server/github/http";
import { jsonError } from "./responses";

async function read(response: Response) {
  return { status: response.status, cache: response.headers.get("cache-control"), body: await response.json() };
}

describe("safe HTTP error mapping", () => {
  it.each([
    ["UNAUTHENTICATED", 401, "unauthenticated"],
    ["GITHUB_REAUTH_REQUIRED", 401, "github_reauth_required"],
    ["INVALID_ORIGIN", 403, "invalid_origin"],
    ["AI_CONSENT_REQUIRED", 403, "ai_consent_required"],
    ["PUBLIC_COLLECTION_REQUIRES_PROJECTS", 400, "public_collection_requires_projects"],
    ["REPOSITORY_NOT_FOUND", 404, "not_found"],
    ["REPOSITORY_NOT_TRACKED", 404, "repository_not_tracked"],
    ["UNPUBLISH_COLLECTION_BEFORE_DELETE", 409, "unpublish_collection_before_delete"],
    ["AI_PROVIDER_NOT_CONFIGURED", 503, "ai_provider_not_configured"],
    ["AI_PROVIDER_REQUEST_FAILED", 502, "ai_provider_request_failed"],
  ])("maps %s to HTTP %i", async (code, status, error) => {
    const result = await read(jsonError(new Error(code)));
    expect(result.status).toBe(status);
    expect(result.body).toEqual({ error });
    expect(result.cache).toBe("no-store");
  });

  it("never exposes internal error messages", async () => {
    const result = await read(jsonError(new Error("secret database connection string leaked")));
    expect(result.status).toBe(500);
    expect(result.body).toEqual({ error: "request_failed" });
  });

  it("maps GitHub rate limits to 429 and unknown upstream failures to 502", async () => {
    expect((await read(jsonError(new GitHubApiError("rate_limited", 403)))).status).toBe(429);
    expect((await read(jsonError(new GitHubApiError("upstream_error", 500)))).status).toBe(502);
  });
});
