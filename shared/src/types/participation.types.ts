export interface ParticipationRecordDTO {
  participationId: number;
  activityId: number;
  activityTitle?: string;
  cellName?: string;
  alumniId: number;
  alumniName?: string;
  invitationId?: number | null;
  role: string;
  contributionType?: string | null;
  attended: boolean;
  pointsAwarded: number;
  evidenceUrl?: string | null;
  completionStatus?: string | null;
  requiresApproval?: boolean;
  verifiedBy?: number | null;
  verifiedByName?: string | null;
  verifiedAt?: string | null;
}

export interface DualSignOffConfigDTO {
  thresholdPoints: number;
  updatedAt?: string;
}

export interface AttendanceSubmissionPayload {
  activityId: number;
  alumniId: number;
  invitationId?: number;
  role: string;
  attended: boolean;
  pointsAwarded: number;
  evidenceUrl?: string;
  completionStatus?: string;
}

export interface ScoringPolicyDTO {
  policyId: number;
  activityType: string;
  defaultPoints: number;
  description?: string | null;
  updatedById?: number;
  updatedAt?: string;
}
