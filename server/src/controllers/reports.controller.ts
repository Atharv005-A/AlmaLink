import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { serializeCsvRows, serializeExcelHtmlTable } from "../utils/report-export.js";
import {
  buildAlumniDirectoryWhere,
  matchesSkillQuery,
  parsePositiveIntQuery,
} from "../utils/alumni-query.js";

interface ActivityReportFilters {
  startDate?: string;
  endDate?: string;
  cellId?: number;
  categoryId?: number;
}

function parseValidDate(value: unknown, endOfDay = false): Date | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  }
  return date;
}

function buildActivityWhere(query: Request["query"]): {
  where: Record<string, unknown>;
  filters: ActivityReportFilters;
} {
  const startDateObj = parseValidDate(query.startDate);
  const endDateObj = parseValidDate(query.endDate, true);
  const cellId = parsePositiveIntQuery(query.cellId);
  const categoryId = parsePositiveIntQuery(query.categoryId);

  const where: Record<string, unknown> = {};
  if (startDateObj || endDateObj) {
    where.startAt = {
      ...(startDateObj ? { gte: startDateObj } : {}),
      ...(endDateObj ? { lte: endDateObj } : {}),
    };
  }
  if (cellId) where.cellId = cellId;
  if (categoryId) where.categoryId = categoryId;

  return {
    where,
    filters: {
      startDate: typeof query.startDate === "string" ? query.startDate || undefined : undefined,
      endDate: typeof query.endDate === "string" ? query.endDate || undefined : undefined,
      cellId,
      categoryId,
    },
  };
}

export class ReportsController {
  /**
   * GET /api/reports/summary
   * Aggregates stats for Admin Engagement Reports & NAAC metrics (with optional filters)
   */
  static async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const { where: activityWhere, filters } = buildActivityWhere(req.query);

      const [
        totalAlumni,
        verifiedAlumni,
        pendingVerifications,
        filteredActivities,
        cells,
        categories,
        participations,
        invitations,
        programStats,
      ] = await Promise.all([
        prisma.alumniProfile.count(),
        prisma.alumniProfile.count({ where: { verificationStatus: "VERIFIED" } }),
        prisma.alumniProfile.count({ where: { verificationStatus: "PENDING" } }),
        prisma.activity.findMany({
          where: activityWhere,
          select: {
            activityId: true,
            cellId: true,
            categoryId: true,
            status: true,
          },
        }),
        prisma.cell.findMany({
          select: { cellId: true, name: true, code: true },
          orderBy: { name: "asc" },
        }),
        prisma.activityCategory.findMany({
          select: { categoryId: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.participation.findMany({
          where: {
            attended: true,
            ...(Object.keys(activityWhere).length > 0 ? { activity: activityWhere } : {}),
          },
          select: {
            alumniId: true,
            pointsAwarded: true,
            activity: {
              select: {
                cellId: true,
                categoryId: true,
              },
            },
          },
        }),
        prisma.invitation.findMany({
          where: Object.keys(activityWhere).length > 0 ? { activity: activityWhere } : undefined,
          select: {
            status: true,
          },
        }),
        prisma.alumniProfile.groupBy({
          by: ["program"],
          _count: { alumniId: true },
        }),
      ]);

      const totalActivities = filteredActivities.length;
      const completedActivities = filteredActivities.filter((a) => a.status === "COMPLETED").length;

      const totalInvitations = invitations.length;
      const acceptedInvitations = invitations.filter((i) => i.status === "ACCEPTED").length;
      const acceptanceRate =
        totalInvitations > 0 ? Math.round((acceptedInvitations / totalInvitations) * 100) : 0;

      const totalPointsAwarded = participations.reduce((sum, p) => sum + p.pointsAwarded, 0);
      const engagedAlumniCount = new Set(participations.map((p) => p.alumniId)).size;

      const visibleCells = filters.cellId
        ? cells.filter((c) => c.cellId === filters.cellId)
        : cells;

      const cellBreakdown = visibleCells.map((cell) => {
        const cellActivities = filteredActivities.filter((a) => a.cellId === cell.cellId);
        const cellParticipations = participations.filter((p) => p.activity.cellId === cell.cellId);
        const cellPoints = cellParticipations.reduce((s, p) => s + p.pointsAwarded, 0);
        return {
          cellId: cell.cellId,
          name: cell.name,
          code: cell.code,
          activityCount: cellActivities.length,
          participationCount: cellParticipations.length,
          pointsAwarded: cellPoints,
        };
      });

      const categoryBreakdown = categories
        .filter((cat) => !filters.categoryId || cat.categoryId === filters.categoryId)
        .map((cat) => {
          const catActivities = filteredActivities.filter((a) => a.categoryId === cat.categoryId);
          const catParticipations = participations.filter(
            (p) => p.activity.categoryId === cat.categoryId
          );
          return {
            categoryId: cat.categoryId,
            name: cat.name,
            activityCount: catActivities.length,
            participationCount: catParticipations.length,
          };
        })
        .filter((c) => c.activityCount > 0 || c.participationCount > 0);

      res.status(200).json({
        status: "success",
        data: {
          alumni: {
            total: totalAlumni,
            verified: verifiedAlumni,
            pending: pendingVerifications,
            engaged: engagedAlumniCount,
            programBreakdown: programStats.map((p) => ({
              program: p.program,
              count: p._count.alumniId,
            })),
          },
          activities: {
            total: totalActivities,
            completed: completedActivities,
            totalInvitations,
            acceptedInvitations,
            acceptanceRate,
          },
          engagement: {
            totalPointsAwarded,
            totalAttendedParticipations: participations.length,
            cellBreakdown,
            categoryBreakdown,
          },
          filterOptions: {
            cells,
            categories,
          },
        },
      });
    } catch (err: unknown) {
      console.error("[REPORTS GET SUMMARY ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to generate engagement report." });
    }
  }

  private static async handleExport(
    req: Request,
    res: Response,
    format: "csv" | "excel"
  ): Promise<void> {
    try {
      const type = (req.query.type as string) || "alumni";

      if (type === "alumni") {
        const where = buildAlumniDirectoryWhere(req.query);
        const skill = typeof req.query.skill === "string" ? req.query.skill.trim() : "";

        const rawList = await prisma.alumniProfile.findMany({
          where,
          include: {
            user: { select: { fullName: true, email: true, phone: true, status: true } },
            participations: {
              where: { OR: [{ attended: true }, { pointsAwarded: { gt: 0 } }] },
              select: { pointsAwarded: true },
            },
          },
          orderBy: { graduationYear: "desc" },
        });

        const list = skill
          ? rawList.filter((item) => matchesSkillQuery(item.skills, item.expertise, skill))
          : rawList;

        const headers = [
          "Alumni ID",
          "Full Name",
          "Email",
          "Phone",
          "Enrollment No",
          "Program",
          "Batch",
          "Verification Status",
          "Account Status",
          "Organization",
          "Designation",
          "Points",
        ];
        const rows = list.map((item) => [
          item.alumniId,
          item.user.fullName,
          item.user.email,
          item.user.phone,
          item.enrollmentNo,
          item.program,
          item.graduationYear,
          item.verificationStatus,
          item.user.status,
          item.organization || "",
          item.designation || "",
          item.participations.reduce((sum, p) => sum + p.pointsAwarded, 0),
        ]);

        ReportsController.sendFormattedFile(
          res,
          format,
          "MES IMCC Alumni Directory Export",
          format === "excel" ? "alumni_directory_report.xls" : "alumni_engagement_report.csv",
          headers,
          rows
        );
        return;
      }

      if (type === "activities") {
        const { where: activityWhere } = buildActivityWhere(req.query);
        const list = await prisma.activity.findMany({
          where: activityWhere,
          include: {
            cell: { select: { name: true } },
            category: { select: { name: true } },
            _count: { select: { invitations: true, participations: true } },
          },
          orderBy: { startAt: "desc" },
        });

        const headers = [
          "Activity ID",
          "Title",
          "Cell",
          "Type",
          "Date",
          "Venue",
          "Status",
          "Points",
          "Invitations",
          "Participations",
        ];
        const rows = list.map((item) => [
          item.activityId,
          item.title,
          item.cell.name,
          item.category?.name || "Event",
          item.startAt.toISOString(),
          item.venue,
          item.status,
          item.pointsWeight,
          item._count.invitations,
          item._count.participations,
        ]);

        ReportsController.sendFormattedFile(
          res,
          format,
          "MES IMCC Activities Report",
          format === "excel" ? "activities_report.xls" : "activities_report.csv",
          headers,
          rows
        );
        return;
      }

      res.status(400).json({ status: "fail", message: "Invalid export type." });
    } catch (err: unknown) {
      console.error("[REPORTS EXPORT ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to export report." });
    }
  }

  private static sendFormattedFile(
    res: Response,
    format: "csv" | "excel",
    sheetTitle: string,
    filename: string,
    headers: string[],
    rows: Array<Array<string | number | null | undefined>>
  ): void {
    if (format === "excel") {
      const html = serializeExcelHtmlTable(sheetTitle, headers, rows);
      res.setHeader("Content-Type", "application/vnd.ms-excel; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
      res.status(200).send(html);
      return;
    }

    const csv = serializeCsvRows(headers, rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    res.status(200).send(csv);
  }

  /**
   * GET /api/reports/export/csv
   */
  static async exportCsv(req: Request, res: Response): Promise<void> {
    await ReportsController.handleExport(req, res, "csv");
  }

  /**
   * GET /api/reports/export/excel
   */
  static async exportExcel(req: Request, res: Response): Promise<void> {
    await ReportsController.handleExport(req, res, "excel");
  }
}
