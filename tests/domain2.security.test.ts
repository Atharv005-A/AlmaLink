import { describe, it, expect } from "vitest";
import { Role } from "@almalink/shared";
import {
  assertActivityAllowsInvitations,
  assertCoordinatorCellOwnership,
  assertInvitationOwnership,
  ForbiddenError,
} from "../server/src/utils/authorization.js";

describe("Domain 2 Authorization Ownership Guards", () => {
  it("allows Admins across cells while restricting Cell Coordinators to their assigned cellId", () => {
    expect(() =>
      assertCoordinatorCellOwnership({ role: Role.COLLEGE_ADMIN, cellId: null }, 3)
    ).not.toThrow();
    expect(() =>
      assertCoordinatorCellOwnership({ role: Role.SUPER_ADMIN, cellId: null }, 5)
    ).not.toThrow();
    expect(() =>
      assertCoordinatorCellOwnership({ role: Role.CELL_COORDINATOR, cellId: 2 }, 2)
    ).not.toThrow();

    expect(() =>
      assertCoordinatorCellOwnership({ role: Role.CELL_COORDINATOR, cellId: 1 }, 2)
    ).toThrow(ForbiddenError);
    expect(() =>
      assertCoordinatorCellOwnership({ role: Role.CELL_COORDINATOR, cellId: null }, 1)
    ).toThrow(ForbiddenError);
    expect(() => assertCoordinatorCellOwnership(undefined, 1)).toThrow(ForbiddenError);
  });

  it("allows an alumnus to RSVP only to their own invitation", () => {
    expect(() => assertInvitationOwnership(42, 42)).not.toThrow();
    expect(() => assertInvitationOwnership(42, 99)).toThrow(ForbiddenError);
    expect(() => assertInvitationOwnership(42, null)).toThrow(ForbiddenError);
    expect(() => assertInvitationOwnership(42, undefined)).toThrow(ForbiddenError);
  });

  it("allows invitation dispatch only for PUBLISHED or ONGOING activities", () => {
    expect(() => assertActivityAllowsInvitations("PUBLISHED")).not.toThrow();
    expect(() => assertActivityAllowsInvitations("ONGOING")).not.toThrow();

    expect(() => assertActivityAllowsInvitations("DRAFT")).toThrow(/DRAFT/);
    expect(() => assertActivityAllowsInvitations("COMPLETED", "send RSVP reminders")).toThrow(
      /COMPLETED/
    );
  });
});
