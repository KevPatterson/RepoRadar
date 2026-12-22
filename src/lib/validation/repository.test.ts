import { describe, expect, it } from "vitest";
import { trackedRepositorySchema } from "./repository";
const valid = { schemaVersion: 1, userId: "b3b7dca2-3b9f-4a67-a4d9-3b5b0d8f1b12", repositoryId: "123456", fullName: "octocat/hello-world", visibility: "public", enabled: true, createdAt: "2026-12-21T00:00:00.000Z", updatedAt: "2026-12-21T00:00:00.000Z" };
describe("trackedRepositorySchema", () => {
  it("accepts a valid tracked repository", () => expect(trackedRepositorySchema.safeParse(valid).success).toBe(true));
  it("rejects an invalid repository slug", () => expect(trackedRepositorySchema.safeParse({ ...valid, fullName: "not-a-full-name" }).success).toBe(false));
  it("rejects unknown visibility", () => expect(trackedRepositorySchema.safeParse({ ...valid, visibility: "secret" }).success).toBe(false));
});
