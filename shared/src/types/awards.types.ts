import { AwardNominationStatus } from "../enums/award-status.enum.js";

export interface AwardNominationDTO {
  nominationId: number;
  academicYear: string;
  cellId: number;
  cellName?: string;
  alumniId: number;
  alumniName?: string;
  enrollmentNo?: string;
  program?: string;
  graduationYear?: number;
  nominatedBy: number;
  nominatorName?: string;
  justification: string;
  status: AwardNominationStatus;
  certificateUrl?: string | null;
  voteCount?: number | null;
  createdAt: string;
}

export interface NominationSubmissionPayload {
  academicYear: string;
  cellId: number;
  alumniId: number;
  justification: string;
}

export interface AwardVoteDTO {
  voteId: number;
  nominationId: number;
  voterId: number;
  academicYear: string;
  createdAt: string;
}

export type AwardCyclePhase =
  | "NOT_CONFIGURED"
  | "NOMINATION_SCHEDULED"
  | "NOMINATION_OPEN"
  | "NOMINATION_ENDED"
  | "VOTING_SCHEDULED"
  | "VOTING_OPEN"
  | "VOTING_ENDED"
  | "COMPLETED";

export interface AwardCycleDTO {
  cycleId: number | null;
  academicYear: string;
  nominationStartAt: string | null;
  nominationEndAt: string | null;
  nominationClosedAt: string | null;
  votingStartAt: string | null;
  votingEndAt: string | null;
  votingClosedAt: string | null;
  resultAnnouncedAt: string | null;
  status: string;
  phase: AwardCyclePhase;
  canNominate: boolean;
  canCloseNomination: boolean;
  canExtendNomination: boolean;
  canOpenVoting: boolean;
  canCloseVoting: boolean;
  canExtendVoting: boolean;
  canVote: boolean;
  canAnnounceResult: boolean;
  votesVisible: boolean;
  openedByName?: string | null;
  updatedAt?: string | null;
}

export interface LeaderboardActivityBreakdown {
  activityId: number;
  activityTitle: string;
  role: string;
  pointsAwarded: number;
  attendedAt?: string;
  cellName?: string;
}

export interface LeaderboardEntryDTO {
  rank: number;
  alumniId: number;
  alumniName: string;
  email?: string;
  graduationYear?: number;
  program?: string;
  primaryCellName?: string;
  activitiesCount: number;
  totalPoints: number;
  activities?: LeaderboardActivityBreakdown[];
}
