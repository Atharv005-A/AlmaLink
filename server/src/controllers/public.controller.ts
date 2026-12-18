import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { buildPublicOverviewPayload } from "../utils/public-overview.js";

export class PublicController {
  /**
   * GET /api/public/overview
   * Returns active campus cells and aggregate non-PII counts for the public homepage.
   */
  static async getOverview(_req: Request, res: Response): Promise<void> {
    try {
      const [cells, verifiedAlumniCount, publishedActivitiesCount] = await Promise.all([
        prisma.cell.findMany({
          where: { isActive: true },
          select: {
            cellId: true,
            code: true,
            name: true,
            description: true,
          },
          orderBy: { cellId: "asc" },
        }),
        prisma.alumniProfile.count({
          where: { verificationStatus: "VERIFIED" },
        }),
        prisma.activity.count({
          where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
        }),
      ]);

      res.status(200).json({
        status: "success",
        data: buildPublicOverviewPayload({
          cells,
          verifiedAlumniCount,
          publishedActivitiesCount,
        }),
      });
    } catch (error) {
      console.error("Error fetching public overview:", error);
      res.status(500).json({
        status: "error",
        message: "Failed to fetch institutional overview.",
      });
    }
  }
}
