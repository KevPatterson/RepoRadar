const PATH_SEGMENT_PATTERN = /^[a-zA-Z0-9._-]+$/;
const STORAGE_ROOT = ["rr", "v1"] as const;

function validateSegments(pathname: string, allowTrailingSlash: boolean): string[] {
  if (typeof pathname !== "string" || pathname.length > 512) {
    throw new Error("Invalid private Blob path.");
  }

  const normalized = allowTrailingSlash ? pathname.replace(/\/$/, "") : pathname;
  const segments = normalized.split("/");

  if (
    segments.length < 3 ||
    segments[0] !== STORAGE_ROOT[0] ||
    segments[1] !== STORAGE_ROOT[1] ||
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment === ".." ||
        !PATH_SEGMENT_PATTERN.test(segment),
    )
  ) {
    throw new Error("Private Blob paths must stay under rr/v1 and use safe path segments.");
  }

  return segments;
}

export function assertPrivateBlobPath(pathname: string): string {
  validateSegments(pathname, false);
  return pathname;
}

export function assertPrivateBlobPrefix(prefix: string): string {
  validateSegments(prefix, true);
  return prefix.endsWith("/") ? prefix : `${prefix}/`;
}
