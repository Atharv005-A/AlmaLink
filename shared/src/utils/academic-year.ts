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

/**
 * Resolves an Indian academic year string (e.g. "2026-27") to its inclusive
 * July 1 – June 30 IST boundary Date range, or null if malformed.
 */
export function getAcademicYearDateRange(academicYear?: string): { start: Date; end: Date } | null {
  if (!academicYear) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(academicYear.trim());
  if (!match) return null;

  const startYear = parseInt(match[1], 10);
  const expectedShort = String((startYear + 1) % 100).padStart(2, "0");
  if (match[2] !== expectedShort) return null;

  return {
    start: new Date(`${startYear}-07-01T00:00:00.000+05:30`),
    end: new Date(`${startYear + 1}-06-30T23:59:59.999+05:30`),
  };
}
