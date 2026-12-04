import type { Request } from "express";

export function parsePositiveIntQuery(value: unknown): number | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? undefined : parsed;
}

/**
 * Shared Prisma filter builder for Staff Alumni Directory listing and CSV/Excel exports.
 */
export function buildAlumniDirectoryWhere(query: Request["query"]): Record<string, unknown> {
  const status = typeof query.status === "string" ? query.status : undefined;
  const program = typeof query.program === "string" ? query.program : undefined;
  const industry = typeof query.industry === "string" ? query.industry.trim() : "";
  const format = typeof query.format === "string" ? query.format : undefined;
  const search = typeof query.search === "string" ? query.search.trim() : "";
  const graduationYear = parsePositiveIntQuery(query.graduationYear);

  const where: Record<string, unknown> = {};

  if (status && status !== "ALL") {
    where.verificationStatus = status;
  }

  if (program && program !== "ALL") {
    where.program = program;
  }

  if (graduationYear) {
    where.graduationYear = graduationYear;
  }

  if (industry) {
    where.industry = { contains: industry, mode: "insensitive" };
  }

  if (format && format !== "ALL") {
    where.preferredFormat = format;
  }

  if (search) {
    where.OR = [
      { enrollmentNo: { contains: search, mode: "insensitive" } },
      { organization: { contains: search, mode: "insensitive" } },
      { designation: { contains: search, mode: "insensitive" } },
      { industry: { contains: search, mode: "insensitive" } },
      { user: { fullName: { contains: search, mode: "insensitive" } } },
      { user: { email: { contains: search, mode: "insensitive" } } },
    ];
  }

  return where;
}

/**
 * Case-insensitive skill/expertise substring matcher for JSON array profile fields.
 */
export function matchesSkillQuery(
  skills: unknown,
  expertise: unknown,
  skillQuery?: string
): boolean {
  const normalized = skillQuery?.trim().toLowerCase();
  if (!normalized) return true;
  const combined = [
    ...(Array.isArray(skills) ? skills : []),
    ...(Array.isArray(expertise) ? expertise : []),
  ];
  return combined.some((item) => String(item).toLowerCase().includes(normalized));
}
