import "server-only";
import { del, get, head, list, put } from "@vercel/blob";
import { env } from "@/lib/env";
import { assertPrivateBlobPath, assertPrivateBlobPrefix } from "./blob-path";

function assertBlobConfigured() {
  const hasOidcConfiguration = Boolean(
    process.env.VERCEL_OIDC_TOKEN && env.BLOB_STORE_ID,
  );

  if (!hasOidcConfiguration && !env.BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      "Private Blob storage is not configured. Connect a private Blob store through Vercel OIDC or set BLOB_READ_WRITE_TOKEN for a non-Vercel environment.",
    );
  }
}

function serializeJson(value: unknown): string {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new Error("The supplied value cannot be serialized as JSON.");
  }
  return serialized;
}

/**
 * Create a private object. Existing objects are not overwritten.
 * The caller must build pathname from the authenticated server-side user ID.
 */
export async function createPrivateJson(pathname: string, value: unknown) {
  assertBlobConfigured();
  const safePath = assertPrivateBlobPath(pathname);

  return put(safePath, serializeJson(value), {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/json",
  });
}

/**
 * Replace an existing object only when the caller still holds its current ETag.
 * A stale ETag is rejected by Blob, preventing a lost update for this object.
 */
export async function updatePrivateJson(
  pathname: string,
  value: unknown,
  expectedEtag: string,
) {
  assertBlobConfigured();
  const safePath = assertPrivateBlobPath(pathname);

  if (!expectedEtag.trim()) {
    throw new Error("A current Blob ETag is required for conditional updates.");
  }

  return put(safePath, serializeJson(value), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    ifMatch: expectedEtag,
  });
}

/** Read a private JSON object without serving a cached copy. */
export async function readPrivateJson<T = unknown>(
  pathname: string,
): Promise<T | null> {
  assertBlobConfigured();
  const safePath = assertPrivateBlobPath(pathname);
  const result = await get(safePath, {
    access: "private",
    useCache: false,
  });

  if (!result) {
    return null;
  }

  if (result.statusCode !== 200 || !result.stream) {
    throw new Error("The private Blob object could not be read.");
  }

  const body = await new Response(result.stream).text();

  try {
    return JSON.parse(body) as T;
  } catch {
    throw new Error("The private Blob object does not contain valid JSON.");
  }
}

/** List objects under one validated, namespace-scoped prefix. */
export async function listPrivateObjects(prefix: string) {
  assertBlobConfigured();
  const safePrefix = assertPrivateBlobPrefix(prefix);
  return list({ prefix: safePrefix });
}

/** Delete by validated object pathname, never by a browser-supplied URL. */
export async function deletePrivateObject(pathname: string) {
  assertBlobConfigured();
  const safePath = assertPrivateBlobPath(pathname);
  return del(safePath);
}

/** Inspect an object by validated pathname to obtain metadata such as ETag. */
export async function inspectPrivateObject(pathname: string) {
  assertBlobConfigured();
  const safePath = assertPrivateBlobPath(pathname);
  return head(safePath);
}
