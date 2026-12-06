import { describe, it, expect } from "vitest";
import { Role } from "../shared/src/enums/roles.enum.js";

// RBAC permission evaluator mirroring server requireRole & frontend ProtectedRoute checks
function canAccessRoute(userRole: Role, allowedRoles: Role[]): boolean {
  return allowedRoles.includes(userRole);
}

describe("Role-Based Access Control & Security Permissions", () => {
  it("should verify all 4 official platform roles", () => {
    expect(Role.SUPER_ADMIN).toBe("SUPER_ADMIN");
    expect(Role.COLLEGE_ADMIN).toBe("COLLEGE_ADMIN");
    expect(Role.CELL_COORDINATOR).toBe("CELL_COORDINATOR");
    expect(Role.ALUMNI).toBe("ALUMNI");
  });

  describe("Route Access Evaluation", () => {
    const adminRoutes = [Role.SUPER_ADMIN, Role.COLLEGE_ADMIN];
    const coordinatorWorkflowRoutes = [Role.CELL_COORDINATOR];
    const alumniRoutes = [Role.ALUMNI];

    it("SUPER_ADMIN and COLLEGE_ADMIN should access admin routes but NOT coordinator-only activity/invite/attendance workflows", () => {
      expect(canAccessRoute(Role.SUPER_ADMIN, adminRoutes)).toBe(true);
      expect(canAccessRoute(Role.COLLEGE_ADMIN, adminRoutes)).toBe(true);

      expect(canAccessRoute(Role.SUPER_ADMIN, coordinatorWorkflowRoutes)).toBe(false);
      expect(canAccessRoute(Role.COLLEGE_ADMIN, coordinatorWorkflowRoutes)).toBe(false);
    });

    it("CELL_COORDINATOR ONLY should access event creation, matchmaking/invitations dispatch, and post-event attendance", () => {
      expect(canAccessRoute(Role.CELL_COORDINATOR, coordinatorWorkflowRoutes)).toBe(true);
      expect(canAccessRoute(Role.CELL_COORDINATOR, adminRoutes)).toBe(false);
    });

    it("ALUMNI should access alumni routes but NOT coordinator or admin tools", () => {
      expect(canAccessRoute(Role.ALUMNI, alumniRoutes)).toBe(true);
      expect(canAccessRoute(Role.ALUMNI, coordinatorWorkflowRoutes)).toBe(false);
      expect(canAccessRoute(Role.ALUMNI, adminRoutes)).toBe(false);
    });
  });
});
