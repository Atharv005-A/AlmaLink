import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import { Role } from "@almalink/shared";
import { buildPublicOverviewPayload } from "../server/src/utils/public-overview.js";
import { getRoleDestination } from "../client/src/lib/role-redirect.js";

const mockPrisma = vi.hoisted(() => ({
  cell: {
    findMany: vi.fn(),
  },
  alumniProfile: {
    count: vi.fn(),
  },
  activity: {
    count: vi.fn(),
  },
}));

vi.mock("../server/src/config/prisma.js", () => ({
  prisma: mockPrisma,
}));

import { PublicController } from "../server/src/controllers/public.controller.js";

function createMockResponse() {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe("Public Homepage Overview & Role Destination Wiring", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("buildPublicOverviewPayload", () => {
    it("formats active cells and clamps non-PII aggregate counts", () => {
      const result = buildPublicOverviewPayload({
        cells: [
          {
            cellId: 1,
            code: "TECH",
            name: "Technical & Co-curricular Cell",
            description: "Organizes hackathons and workshops.",
          },
        ],
        verifiedAlumniCount: 42,
        publishedActivitiesCount: -3,
      });

      expect(result).toEqual({
        cells: [
          {
            cellId: 1,
            code: "TECH",
            name: "Technical & Co-curricular Cell",
            description: "Organizes hackathons and workshops.",
          },
        ],
        stats: {
          activeCellsCount: 1,
          verifiedAlumniCount: 42,
          publishedActivitiesCount: 0,
        },
      });
    });
  });

  describe("PublicController.getOverview", () => {
    it("queries only active cells and aggregate counts without PII", async () => {
      mockPrisma.cell.findMany.mockResolvedValue([
        {
          cellId: 1,
          code: "TECH",
          name: "Technical & Co-curricular Cell",
          description: "Hackathons and workshops.",
        },
        {
          cellId: 2,
          code: "PLACE",
          name: "Placement & Career Guidance Cell",
          description: "Mock interviews and career talks.",
        },
      ]);
      mockPrisma.alumniProfile.count.mockResolvedValue(284);
      mockPrisma.activity.count.mockResolvedValue(14);

      const res = createMockResponse();
      await PublicController.getOverview({} as Request, res);

      expect(mockPrisma.cell.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        select: {
          cellId: true,
          code: true,
          name: true,
          description: true,
        },
        orderBy: { cellId: "asc" },
      });
      expect(mockPrisma.alumniProfile.count).toHaveBeenCalledWith({
        where: { verificationStatus: "VERIFIED" },
      });
      expect(mockPrisma.activity.count).toHaveBeenCalledWith({
        where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
      });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        status: "success",
        data: {
          cells: [
            {
              cellId: 1,
              code: "TECH",
              name: "Technical & Co-curricular Cell",
              description: "Hackathons and workshops.",
            },
            {
              cellId: 2,
              code: "PLACE",
              name: "Placement & Career Guidance Cell",
              description: "Mock interviews and career talks.",
            },
          ],
          stats: {
            activeCellsCount: 2,
            verifiedAlumniCount: 284,
            publishedActivitiesCount: 14,
          },
        },
      });
    });

    it("returns 500 when database query fails", async () => {
      mockPrisma.cell.findMany.mockRejectedValue(new Error("DB unavailable"));
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = createMockResponse();
      await PublicController.getOverview({} as Request, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        status: "error",
        message: "Failed to fetch institutional overview.",
      });
      consoleSpy.mockRestore();
    });
  });

  describe("getRoleDestination", () => {
    it("routes unauthenticated or unknown visitors appropriately", () => {
      expect(getRoleDestination(null)).toEqual({ path: "/login", label: "Sign in" });
      expect(getRoleDestination({ role: "UNKNOWN" })).toEqual({
        path: "/",
        label: "Return Home",
      });
    });

    it("routes admins and coordinators to their respective workspaces", () => {
      expect(getRoleDestination({ role: Role.SUPER_ADMIN })).toEqual({
        path: "/admin/dashboard",
        label: "Open Admin Dashboard",
      });
      expect(getRoleDestination({ role: Role.COLLEGE_ADMIN })).toEqual({
        path: "/admin/dashboard",
        label: "Open Admin Dashboard",
      });
      expect(getRoleDestination({ role: Role.CELL_COORDINATOR })).toEqual({
        path: "/coordinator/dashboard",
        label: "Open Cell Workspace",
      });
    });

    it("routes verified vs pending alumni to portal home or pending notice", () => {
      expect(
        getRoleDestination(
          { role: Role.ALUMNI, fullName: "Aarav Deshmukh", email: "aarav@example.com" },
          "VERIFIED"
        )
      ).toEqual({
        path: "/alumni/home",
        label: "Open Alumni Portal",
      });

      expect(
        getRoleDestination(
          { role: Role.ALUMNI, fullName: "Aarav Deshmukh", email: "aarav@example.com" },
          "PENDING"
        )
      ).toEqual({
        path: "/alumni/pending",
        label: "Check Verification Status",
        state: { fullName: "Aarav Deshmukh", email: "aarav@example.com" },
      });
    });
  });
});
