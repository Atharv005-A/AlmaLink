import { Role } from "@almalink/shared";

export class ForbiddenError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Ensures a Cell Coordinator only accesses or mutates records belonging to their assigned cell.
 * College Admin and Super Admin bypass cell restriction.
 */
export function assertCoordinatorCellOwnership(
  user: { role?: Role | string; cellId?: number | null } | undefined,
  resourceCellId: number
): void {
  if (!user) {
    throw new ForbiddenError("Authentication required.");
  }
  if (user.role === Role.SUPER_ADMIN || user.role === Role.COLLEGE_ADMIN) {
    return;
  }
  if (!user.cellId || user.cellId !== resourceCellId) {
    throw new ForbiddenError(
      "Forbidden: You may only access activities and records for your assigned cell."
    );
  }
}

/**
 * Ensures an alumnus only responds to invitations addressed to their own AlumniProfile.
 */
export function assertInvitationOwnership(
  invitationAlumniId: number,
  requestingAlumniId: number | null | undefined
): void {
  if (!requestingAlumniId || invitationAlumniId !== requestingAlumniId) {
    throw new ForbiddenError(
      "Forbidden: You may only respond to invitations addressed to your account."
    );
  }
}

/**
 * Ensures invitations and RSVP reminders are only dispatched for active
 * (PUBLISHED or ONGOING) activities — never for unpublished DRAFTs or terminal COMPLETED events.
 */
export function assertActivityAllowsInvitations(
  status: string,
  action = "dispatch invitations"
): void {
  if (status !== "PUBLISHED" && status !== "ONGOING") {
    throw new Error(
      `Cannot ${action} while activity is ${status}. Only Published or Ongoing activities are eligible.`
    );
  }
}
