import { Role } from "@almalink/shared";

export interface AssignmentValidationUser {
  userId: number;
  fullName: string;
  status: string;
  role: { name: string };
}

export interface AssignmentValidationCell {
  cellId: number;
  name: string;
  isActive: boolean;
}

export type AssignmentValidationResult =
  { ok: true } | { ok: false; statusCode: 400 | 404; message: string };

/**
 * Validates that a coordinator assignment target cell and staff user exist and are eligible.
 */
export function validateCoordinatorAssignment(
  targetUser: AssignmentValidationUser | null,
  targetCell: AssignmentValidationCell | null
): AssignmentValidationResult {
  if (!targetCell) {
    return { ok: false, statusCode: 404, message: "Target cell not found." };
  }
  if (!targetUser) {
    return { ok: false, statusCode: 404, message: "Staff user not found." };
  }
  if (targetUser.role.name !== Role.CELL_COORDINATOR) {
    return {
      ok: false,
      statusCode: 400,
      message: "Only Cell Coordinator accounts can be assigned to a specific cell.",
    };
  }
  if (targetUser.status === "INACTIVE" || targetUser.status === "ARCHIVED") {
    return {
      ok: false,
      statusCode: 400,
      message: "Cannot assign an inactive or archived account. Reactivate the account first.",
    };
  }
  return { ok: true };
}

/**
 * Builds a concise audit detail string documenting cell assignment or handover.
 */
export function buildAssignmentAuditDetails(
  coordinatorName: string,
  previousCellName: string | null | undefined,
  nextCellName: string
): string {
  if (previousCellName && previousCellName !== nextCellName) {
    return `Transferred ${coordinatorName} from ${previousCellName} to ${nextCellName}`;
  }
  return `Assigned ${coordinatorName} to ${nextCellName}`;
}

export interface InvitedDeleteValidationTarget {
  userId: number;
  fullName: string;
  email: string;
  status: string;
  role: { name: string };
  _count: {
    headedCells: number;
    createdActivities: number;
    sentInvitations: number;
    verifiedParticipations: number;
    verifiedAlumni: number;
    updatedScoringPolicies: number;
    awardNominations: number;
    awardVotes: number;
    auditLogs: number;
  };
}

/**
 * Ensures only unaccepted staff invitations with zero historical records can be hard-deleted.
 */
export function validateInvitedStaffDeletion(
  targetUser: InvitedDeleteValidationTarget | null,
  actorId?: number
): AssignmentValidationResult {
  if (!targetUser) {
    return { ok: false, statusCode: 404, message: "Staff member not found." };
  }
  if (actorId && targetUser.userId === actorId) {
    return { ok: false, statusCode: 400, message: "You cannot delete your own account." };
  }
  if (
    ![Role.CELL_COORDINATOR, Role.COLLEGE_ADMIN, Role.SUPER_ADMIN].includes(
      targetUser.role.name as Role
    )
  ) {
    return { ok: false, statusCode: 400, message: "Target user is not a staff invitation." };
  }
  if (targetUser.status !== "INVITED") {
    return {
      ok: false,
      statusCode: 400,
      message: "Only pending staff invitations that have not been accepted can be deleted.",
    };
  }

  const historyCount = Object.values(targetUser._count).reduce((sum, count) => sum + count, 0);
  if (historyCount > 0) {
    return {
      ok: false,
      statusCode: 400,
      message:
        "This account has existing activity or audit history and cannot be deleted. Deactivate it instead.",
    };
  }

  return { ok: true };
}
