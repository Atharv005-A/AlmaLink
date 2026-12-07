import { describe, it, expect } from "vitest";
import {
  createCellSchema,
  assignCoordinatorSchema,
  inviteStaffSchema,
} from "../shared/src/schemas/cell.schema.js";
import { Role } from "../shared/src/enums/roles.enum.js";
import {
  validateCoordinatorAssignment,
  buildAssignmentAuditDetails,
  validateInvitedStaffDeletion,
} from "../server/src/utils/staff-assignment.js";

function getCellFocusSummary(code: string, description?: string | null): string {
  if (code === "TECH") return "Workshops · Hackathons";
  if (code === "PLACE") return "Interviews · Career Guidance";
  if (code === "CULT") return "Arts · Cultural Events";
  if (code === "SPORTS") return "Sports · Coaching";
  if (code === "ECELL") return "Founders · Mentoring";
  if (description) return description.slice(0, 32) + "...";
  return "General Campus Engagement";
}

function getStaffDisplayRole(roleName: string): string {
  if (roleName === "COLLEGE_ADMIN" || roleName === "SUPER_ADMIN") {
    return "Admin · HOD";
  }
  return "Coordinator";
}

describe("Staff and Cells Management (Module 5)", () => {
  describe("createCellSchema Validation", () => {
    it("should accept valid cell creation input with coordinator", () => {
      const valid = {
        name: "Entrepreneurship & Innovation Cell",
        code: "ecell",
        description: "Connect alumni founders with student startups",
        coordinatorUserId: 7,
        status: "Active",
      };
      const result = createCellSchema.safeParse(valid);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.code).toBe("ECELL");
        expect(result.data.coordinatorUserId).toBe(7);
      }
    });

    it("should reject cell names shorter than 2 characters", () => {
      const result = createCellSchema.safeParse({
        name: "E",
        code: "ECELL",
      });
      expect(result.success).toBe(false);
    });

    it("should reject cell codes longer than 20 characters", () => {
      const result = createCellSchema.safeParse({
        name: "Very Long Cell Name",
        code: "THISISAREALLYLONGERCELLCODENAME",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("inviteStaffSchema Validation", () => {
    it("should validate complete staff invitation input matching Figma", () => {
      const validInvite = {
        fullName: "Prof. Nikhil Apte",
        email: "nikhil.apte@imcc.mespune.in",
        cellId: 5,
        role: "CELL_COORDINATOR" as const,
        message: "Please join IMCC AlmaLink to coordinate Entrepreneurship cell activities.",
        sendEmailImmediately: true,
      };
      const result = inviteStaffSchema.safeParse(validInvite);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("nikhil.apte@imcc.mespune.in");
        expect(result.data.sendEmailImmediately).toBe(true);
      }
    });

    it("should reject invalid email addresses", () => {
      const result = inviteStaffSchema.safeParse({
        fullName: "Prof. Nikhil Apte",
        email: "not-an-email",
        cellId: 5,
        role: "CELL_COORDINATOR",
      });
      expect(result.success).toBe(false);
    });

    it("should reject unauthorized roles outside coordinator or admin", () => {
      const result = inviteStaffSchema.safeParse({
        fullName: "Alumnus Member",
        email: "alumni@test.com",
        cellId: 1,
        role: "ALUMNI" as any,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("assignCoordinatorSchema", () => {
    it("should accept valid cell and user IDs", () => {
      const result = assignCoordinatorSchema.safeParse({
        cellId: 1,
        userId: 2,
      });
      expect(result.success).toBe(true);
    });
  });

  describe("Cell Focus Summary Helpers", () => {
    it("should map standard IMCC cell codes to Figma focus strings", () => {
      expect(getCellFocusSummary("TECH")).toBe("Workshops · Hackathons");
      expect(getCellFocusSummary("PLACE")).toBe("Interviews · Career Guidance");
      expect(getCellFocusSummary("CULT")).toBe("Arts · Cultural Events");
      expect(getCellFocusSummary("SPORTS")).toBe("Sports · Coaching");
      expect(getCellFocusSummary("ECELL")).toBe("Founders · Mentoring");
    });

    it("should fallback gracefully for custom cell descriptions", () => {
      expect(getCellFocusSummary("RESEARCH", "Advancing faculty research")).toBe(
        "Advancing faculty research..."
      );
    });
  });

  describe("Staff Display Role Mapping", () => {
    it("should map college administration to Admin · HOD", () => {
      expect(getStaffDisplayRole("COLLEGE_ADMIN")).toBe("Admin · HOD");
      expect(getStaffDisplayRole("SUPER_ADMIN")).toBe("Admin · HOD");
    });

    it("should map cell coordinator to Coordinator", () => {
      expect(getStaffDisplayRole("CELL_COORDINATOR")).toBe("Coordinator");
    });
  });

  describe("Coordinator Assignment Validation & Handover Helpers", () => {
    const activeCell = { cellId: 2, name: "Placement Cell", isActive: true };

    it("rejects assignment when target cell or user is missing", () => {
      expect(
        validateCoordinatorAssignment(
          {
            userId: 3,
            fullName: "Prof. Test",
            status: "ACTIVE",
            role: { name: Role.CELL_COORDINATOR },
          },
          null
        )
      ).toEqual({ ok: false, statusCode: 404, message: "Target cell not found." });

      expect(validateCoordinatorAssignment(null, activeCell)).toEqual({
        ok: false,
        statusCode: 404,
        message: "Staff user not found.",
      });
    });

    it("rejects non-coordinator roles and inactive/archived accounts", () => {
      expect(
        validateCoordinatorAssignment(
          { userId: 4, fullName: "Alumnus", status: "ACTIVE", role: { name: Role.ALUMNI } },
          activeCell
        )
      ).toEqual({
        ok: false,
        statusCode: 400,
        message: "Only Cell Coordinator accounts can be assigned to a specific cell.",
      });

      expect(
        validateCoordinatorAssignment(
          {
            userId: 5,
            fullName: "Retired Coordinator",
            status: "INACTIVE",
            role: { name: Role.CELL_COORDINATOR },
          },
          activeCell
        )
      ).toEqual({
        ok: false,
        statusCode: 400,
        message: "Cannot assign an inactive or archived account. Reactivate the account first.",
      });
    });

    it("allows active and invited coordinators and formats transfer audit strings", () => {
      expect(
        validateCoordinatorAssignment(
          {
            userId: 6,
            fullName: "Invited Coordinator",
            status: "INVITED",
            role: { name: Role.CELL_COORDINATOR },
          },
          activeCell
        )
      ).toEqual({ ok: true });

      expect(buildAssignmentAuditDetails("Prof. Test", "Technical Cell", "Placement Cell")).toBe(
        "Transferred Prof. Test from Technical Cell to Placement Cell"
      );
      expect(buildAssignmentAuditDetails("Prof. Test", null, "Placement Cell")).toBe(
        "Assigned Prof. Test to Placement Cell"
      );
    });
  });

  describe("Invited Staff Deletion Guard", () => {
    const emptyCounts = {
      headedCells: 0,
      createdActivities: 0,
      sentInvitations: 0,
      verifiedParticipations: 0,
      verifiedAlumni: 0,
      updatedScoringPolicies: 0,
      awardNominations: 0,
      awardVotes: 0,
      auditLogs: 0,
    };

    it("rejects missing users, self-deletion, and non-staff users", () => {
      expect(validateInvitedStaffDeletion(null, 1)).toEqual({
        ok: false,
        statusCode: 404,
        message: "Staff member not found.",
      });

      expect(
        validateInvitedStaffDeletion(
          {
            userId: 1,
            fullName: "Admin",
            email: "admin@imcc.mespune.in",
            status: "INVITED",
            role: { name: Role.COLLEGE_ADMIN },
            _count: emptyCounts,
          },
          1
        )
      ).toEqual({
        ok: false,
        statusCode: 400,
        message: "You cannot delete your own account.",
      });

      expect(
        validateInvitedStaffDeletion(
          {
            userId: 9,
            fullName: "Alumnus",
            email: "alum@test.com",
            status: "INVITED",
            role: { name: Role.ALUMNI },
            _count: emptyCounts,
          },
          1
        )
      ).toEqual({
        ok: false,
        statusCode: 400,
        message: "Target user is not a staff invitation.",
      });
    });

    it("rejects active staff or invited accounts that already have historical links", () => {
      expect(
        validateInvitedStaffDeletion(
          {
            userId: 10,
            fullName: "Active Staff",
            email: "active@imcc.mespune.in",
            status: "ACTIVE",
            role: { name: Role.CELL_COORDINATOR },
            _count: emptyCounts,
          },
          1
        )
      ).toEqual({
        ok: false,
        statusCode: 400,
        message: "Only pending staff invitations that have not been accepted can be deleted.",
      });

      expect(
        validateInvitedStaffDeletion(
          {
            userId: 11,
            fullName: "Returning Staff",
            email: "returning@imcc.mespune.in",
            status: "INVITED",
            role: { name: Role.CELL_COORDINATOR },
            _count: { ...emptyCounts, createdActivities: 1 },
          },
          1
        )
      ).toEqual({
        ok: false,
        statusCode: 400,
        message:
          "This account has existing activity or audit history and cannot be deleted. Deactivate it instead.",
      });
    });

    it("permits deleting clean unaccepted INVITED coordinators and admins", () => {
      expect(
        validateInvitedStaffDeletion(
          {
            userId: 12,
            fullName: "Invited Coordinator",
            email: "coord@imcc.mespune.in",
            status: "INVITED",
            role: { name: Role.CELL_COORDINATOR },
            _count: emptyCounts,
          },
          1
        )
      ).toEqual({ ok: true });

      expect(
        validateInvitedStaffDeletion(
          {
            userId: 13,
            fullName: "Invited Admin",
            email: "admin2@imcc.mespune.in",
            status: "INVITED",
            role: { name: Role.COLLEGE_ADMIN },
            _count: emptyCounts,
          },
          1
        )
      ).toEqual({ ok: true });
    });
  });
});
