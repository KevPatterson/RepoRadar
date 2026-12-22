import { describe, expect, it, vi } from "vitest";

// El marcador server-only lanza al importarse fuera de Next; en pruebas unitarias se neutraliza.
vi.mock("server-only", () => ({}));

import { assertPrivateBlobPath, assertPrivateBlobPrefix } from "./blob-path";

describe("private Blob path validation", () => {
  it("accepts a namespaced object path", () => {
    expect(assertPrivateBlobPath("rr/v1/users/user-1/profile.json")).toBe(
      "rr/v1/users/user-1/profile.json",
    );
  });

  it("accepts and normalizes a namespace prefix", () => {
    expect(assertPrivateBlobPrefix("rr/v1/users")).toBe("rr/v1/users/");
    expect(assertPrivateBlobPrefix("rr/v1/users/")).toBe("rr/v1/users/");
  });

  it.each([
    "../outside.json",
    "rr/v1/../outside.json",
    "rr/v1//profile.json",
    "rr/v1/users/%2e%2e/profile.json",
    "https://example.com/object.json",
    "rr/v2/users/profile.json",
    "rr/v1/",
  ])("rejects an invalid path: %s", (path) => {
    expect(() => assertPrivateBlobPath(path)).toThrow();
  });
});
