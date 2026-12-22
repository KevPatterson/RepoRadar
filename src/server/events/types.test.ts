import { describe, expect, it } from "vitest";
import { ACTIVITY_EVENT_TYPES, activityEventId, isActivityEventType } from "./types";

describe("activity event identifiers", () => {
  it("produces a deterministic 40-character hexadecimal id", () => {
    const first = activityEventId(42, "commit", "abc123");
    const second = activityEventId(42, "commit", "abc123");
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{40}$/);
  });

  it("separates events by repository, type and source", () => {
    const base = activityEventId(42, "commit", "abc123");
    expect(activityEventId(43, "commit", "abc123")).not.toBe(base);
    expect(activityEventId(42, "release", "abc123")).not.toBe(base);
    expect(activityEventId(42, "commit", "def456")).not.toBe(base);
  });

  it("validates known event types", () => {
    for (const type of ACTIVITY_EVENT_TYPES) expect(isActivityEventType(type)).toBe(true);
    expect(isActivityEventType("unknown")).toBe(false);
    expect(isActivityEventType(null)).toBe(false);
  });
});
