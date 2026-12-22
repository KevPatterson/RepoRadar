import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { DEFAULT_PREFERENCES, preferencesPatchSchema } from "./preferences";

describe("user preferences schema", () => {
  it("accepts partial updates with a valid IANA timezone", () => {
    const parsed = preferencesPatchSchema.parse({
      timezone: "Europe/Madrid",
      notifications: { discord: true },
    });
    expect(parsed.timezone).toBe("Europe/Madrid");
    expect(parsed.notifications).toEqual({ discord: true });
  });

  it("rejects invalid timezones", () => {
    expect(() => preferencesPatchSchema.parse({ timezone: "Mars/Olympus" })).toThrow();
  });

  it("rejects unknown keys to avoid mass assignment", () => {
    expect(() => preferencesPatchSchema.parse({ admin: true })).toThrow();
    expect(() => preferencesPatchSchema.parse({ notifications: { sms: true } })).toThrow();
  });

  it("exposes safe defaults with AI summaries disabled", () => {
    expect(DEFAULT_PREFERENCES.aiSummariesEnabled).toBe(false);
    expect(DEFAULT_PREFERENCES.notifications).toEqual({ inApp: true, discord: false, telegram: false });
  });
});
