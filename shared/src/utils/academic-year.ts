/**
 * Computes the Indian institutional academic year label (e.g. "2026-27"),
 * where each academic session runs July (month index 6) through June.
 */
export function getCurrentAcademicYear(now: Date = new Date()): string {
  const startYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${endYearShort}`;
}

/**
 * Returns the most recent `count` academic year labels starting from the current session.
 */
export function getRecentAcademicYears(count = 3, now: Date = new Date()): string[] {
  if (count <= 0) return [];
  const currentStartYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return Array.from({ length: count }, (_, idx) => {
    const startYear = currentStartYear - idx;
    const endYearShort = String((startYear + 1) % 100).padStart(2, "0");
    return `${startYear}-${endYearShort}`;
  });
}
