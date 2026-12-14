import { describe, it, expect } from "vitest";
import {
  getAcademicYearDateRange,
  getCurrentAcademicYear,
  getRecentAcademicYears,
} from "../shared/src/index.js";

describe("Academic Year Utility", () => {
  it("resolves July through December to currentStartYear-(startYear+1)", () => {
    expect(getCurrentAcademicYear(new Date(2026, 6, 1))).toBe("2026-27");
    expect(getCurrentAcademicYear(new Date(2026, 11, 15))).toBe("2026-27");
  });

  it("resolves January through June to previousYear-currentYear", () => {
    expect(getCurrentAcademicYear(new Date(2026, 0, 10))).toBe("2025-26");
    expect(getCurrentAcademicYear(new Date(2026, 5, 30))).toBe("2025-26");
  });

  it("zero-pads single-digit ending years and handles century rollovers", () => {
    expect(getCurrentAcademicYear(new Date(2005, 8, 1))).toBe("2005-06");
    expect(getCurrentAcademicYear(new Date(2099, 8, 1))).toBe("2099-00");
  });

  it("generates recent academic sessions in descending order", () => {
    expect(getRecentAcademicYears(3, new Date(2026, 11, 11))).toEqual([
      "2026-27",
      "2025-26",
      "2024-25",
    ]);
    expect(getRecentAcademicYears(0, new Date(2026, 11, 11))).toEqual([]);
  });

  it("resolves valid academic year strings to July–June IST date bounds and rejects invalid labels", () => {
    const range = getAcademicYearDateRange("2026-27");
    expect(range).not.toBeNull();
    expect(range!.start.toISOString()).toBe("2026-06-30T18:30:00.000Z");
    expect(range!.end.toISOString()).toBe("2027-06-30T18:29:59.999Z");

    expect(getAcademicYearDateRange("2026-29")).toBeNull();
    expect(getAcademicYearDateRange("invalid")).toBeNull();
    expect(getAcademicYearDateRange(undefined)).toBeNull();
  });
});
