import { createHmac, timingSafeEqual } from "node:crypto";

const SHA256_SIGNATURE_PATTERN = /^sha256=([a-f0-9]{64})$/i;

export function verifyGitHubWebhookSignature(
  rawBody: string | Uint8Array,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature || !secret) {
    return false;
  }

  const match = SHA256_SIGNATURE_PATTERN.exec(signature);
  if (!match) {
    return false;
  }

  const providedDigest = Buffer.from(match[1], "hex");
  const expectedDigest = createHmac("sha256", secret).update(rawBody).digest();

  if (providedDigest.length !== expectedDigest.length) {
    return false;
  }

  return timingSafeEqual(providedDigest, expectedDigest);
}
