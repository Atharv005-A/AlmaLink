import { describe, it, expect } from "vitest";
import { formatRelativeTime, getNotificationDateGroup } from "../client/src/lib/utils.js";

describe("Notifications Date Grouping & Relative Timestamps (Module 8)", () => {
  const fixedNow = new Date("2026-12-04T14:30:00");

  it("should group notifications accurately into Today, Yesterday, and Earlier", () => {
    expect(getNotificationDateGroup("2026-12-04T09:15:00", fixedNow)).toBe("Today");
    expect(getNotificationDateGroup("2026-12-03T18:45:00", fixedNow)).toBe("Yesterday");
    expect(getNotificationDateGroup("2026-12-01T11:00:00", fixedNow)).toBe("Earlier");
  });

  it("should fall back to Earlier for invalid date inputs", () => {
    expect(getNotificationDateGroup("not-a-date", fixedNow)).toBe("Earlier");
  });

  it("should format relative timestamps consistently", () => {
    expect(formatRelativeTime("2026-12-04T14:29:40", fixedNow)).toBe("Just now");
    expect(formatRelativeTime("2026-12-04T14:10:00", fixedNow)).toBe("20m ago");
    expect(formatRelativeTime("2026-12-04T11:30:00", fixedNow)).toBe("3h ago");
    expect(formatRelativeTime("2026-12-03T10:00:00", fixedNow)).toBe("Yesterday");
    expect(formatRelativeTime("2026-11-24T10:00:00", fixedNow)).toBe("24 Nov 2026");
  });
});
