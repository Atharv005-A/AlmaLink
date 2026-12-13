export const DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY = "__DUAL_SIGN_OFF_THRESHOLD__";
export const DEFAULT_DUAL_SIGN_OFF_THRESHOLD = 25;

export interface ParticipationVerificationEvaluation {
  pointsAwarded: number;
  completionStatus: string;
  requiresApproval: boolean;
  verifiedById: number | null;
  verifiedAt: Date | null;
}

/**
 * Evaluates whether recorded attendance points require College Admin dual sign-off.
 * Attended entries exceeding the configured threshold remain pending until an Admin approves.
 */
export function evaluateParticipationVerification(params: {
  attended: boolean;
  pointsAwarded: number;
  dualSignOffThreshold: number;
  verifierId: number;
  requestedCompletionStatus?: string;
  now?: Date;
}): ParticipationVerificationEvaluation {
  const {
    attended,
    pointsAwarded,
    dualSignOffThreshold,
    verifierId,
    requestedCompletionStatus,
    now = new Date(),
  } = params;

  if (!attended) {
    return {
      pointsAwarded: 0,
      completionStatus: requestedCompletionStatus ?? "ABSENT",
      requiresApproval: false,
      verifiedById: verifierId,
      verifiedAt: now,
    };
  }

  const normalizedPoints = Math.max(0, pointsAwarded);
  if (normalizedPoints > dualSignOffThreshold) {
    return {
      pointsAwarded: normalizedPoints,
      completionStatus: "PENDING_APPROVAL",
      requiresApproval: true,
      verifiedById: null,
      verifiedAt: null,
    };
  }

  return {
    pointsAwarded: normalizedPoints,
    completionStatus: requestedCompletionStatus ?? "COMPLETED",
    requiresApproval: false,
    verifiedById: verifierId,
    verifiedAt: now,
  };
}
