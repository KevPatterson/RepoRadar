import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyGitHubWebhookSignature } from "./webhook-signature";

const secret = "test-webhook-secret";
const body = JSON.stringify({ action: "published", repository: { id: 123 } });
const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

describe("verifyGitHubWebhookSignature", () => {
  it("accepts a valid SHA-256 signature for the raw body", () => {
    expect(verifyGitHubWebhookSignature(body, signature, secret)).toBe(true);
  });

  it("rejects a body changed after signing", () => {
    expect(
      verifyGitHubWebhookSignature(`${body} `, signature, secret),
    ).toBe(false);
  });

  it("rejects a missing signature or secret", () => {
    expect(verifyGitHubWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, signature, "")).toBe(false);
  });

  it("rejects unsupported algorithms and malformed digests", () => {
    expect(verifyGitHubWebhookSignature(body, `sha1=${"a".repeat(40)}`, secret)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, "sha256=abc", secret)).toBe(false);
  });
});
