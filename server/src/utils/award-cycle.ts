import { AwardCycleDTO, AwardCyclePhase, AwardCycleStatus, Role } from "@almalink/shared";

export interface AwardCycleRecord {
  cycleId: number;
  academicYear: string;
  nominationStartAt: Date;
  nominationEndAt: Date;
  nominationClosedAt: Date | null;
  votingStartAt: Date | null;
  votingEndAt: Date | null;
  votingClosedAt: Date | null;
  resultAnnouncedAt: Date | null;
  status: string;
  openedByName?: string | null;
  updatedAt?: Date | null;
}

export interface NominationActorContext {
  userId: number;
  role: string;
  cellId?: number | null;
}

function parseIsoDateParts(dateStr: string): string {
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new Error(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date "${dateStr}".`);
  }
  return trimmed;
}

/**
 * Parses a YYYY-MM-DD date string as the start of that calendar day in IST (+05:30).
 */
export function parseIstBoundaryStart(dateStr: string): Date {
  const normalized = parseIsoDateParts(dateStr);
  return new Date(`${normalized}T00:00:00.000+05:30`);
}

/**
 * Parses a YYYY-MM-DD date string as the end of that calendar day in IST (+05:30).
 */
export function parseIstBoundaryEnd(dateStr: string): Date {
  const normalized = parseIsoDateParts(dateStr);
  return new Date(`${normalized}T23:59:59.999+05:30`);
}

/**
 * Computes the effective award cycle phase and allowed governance/action flags.
 */
export function evaluateAwardCycleState(
  cycle: AwardCycleRecord | null,
  academicYear: string,
  hasWinner: boolean,
  now: Date = new Date()
): AwardCycleDTO {
  if (!cycle) {
    const phase: AwardCyclePhase = hasWinner ? "COMPLETED" : "NOT_CONFIGURED";
    return {
      cycleId: null,
      academicYear,
      nominationStartAt: null,
      nominationEndAt: null,
      nominationClosedAt: null,
      votingStartAt: null,
      votingEndAt: null,
      votingClosedAt: null,
      resultAnnouncedAt: null,
      status: hasWinner ? AwardCycleStatus.COMPLETED : "NOT_CONFIGURED",
      phase,
      canNominate: false,
      canCloseNomination: false,
      canExtendNomination: false,
      canOpenVoting: false,
      canCloseVoting: false,
      canExtendVoting: false,
      canVote: false,
      canAnnounceResult: false,
      votesVisible: hasWinner,
      openedByName: null,
      updatedAt: null,
    };
  }

  const nowMs = now.getTime();
  let phase: AwardCyclePhase;

  if (hasWinner || cycle.status === AwardCycleStatus.COMPLETED) {
    phase = "COMPLETED";
  } else if (cycle.status === AwardCycleStatus.VOTING_OPEN) {
    if (cycle.votingClosedAt) {
      phase = "VOTING_ENDED";
    } else if (cycle.votingStartAt && nowMs < cycle.votingStartAt.getTime()) {
      phase = "VOTING_SCHEDULED";
    } else if (cycle.votingEndAt && nowMs > cycle.votingEndAt.getTime()) {
      phase = "VOTING_ENDED";
    } else {
      phase = "VOTING_OPEN";
    }
  } else if (cycle.nominationClosedAt || nowMs > cycle.nominationEndAt.getTime()) {
    phase = "NOMINATION_ENDED";
  } else if (nowMs < cycle.nominationStartAt.getTime()) {
    phase = "NOMINATION_SCHEDULED";
  } else {
    phase = "NOMINATION_OPEN";
  }

  const inNominationLifecycle =
    phase === "NOMINATION_SCHEDULED" || phase === "NOMINATION_OPEN" || phase === "NOMINATION_ENDED";

  const inVotingLifecycle =
    phase === "VOTING_SCHEDULED" || phase === "VOTING_OPEN" || phase === "VOTING_ENDED";

  return {
    cycleId: cycle.cycleId,
    academicYear: cycle.academicYear,
    nominationStartAt: cycle.nominationStartAt.toISOString(),
    nominationEndAt: cycle.nominationEndAt.toISOString(),
    nominationClosedAt: cycle.nominationClosedAt ? cycle.nominationClosedAt.toISOString() : null,
    votingStartAt: cycle.votingStartAt ? cycle.votingStartAt.toISOString() : null,
    votingEndAt: cycle.votingEndAt ? cycle.votingEndAt.toISOString() : null,
    votingClosedAt: cycle.votingClosedAt ? cycle.votingClosedAt.toISOString() : null,
    resultAnnouncedAt: cycle.resultAnnouncedAt ? cycle.resultAnnouncedAt.toISOString() : null,
    status: cycle.status,
    phase,
    canNominate: phase === "NOMINATION_OPEN",
    canCloseNomination: phase === "NOMINATION_SCHEDULED" || phase === "NOMINATION_OPEN",
    canExtendNomination: inNominationLifecycle,
    canOpenVoting: phase === "NOMINATION_ENDED",
    canCloseVoting: phase === "VOTING_SCHEDULED" || phase === "VOTING_OPEN",
    canExtendVoting: inVotingLifecycle,
    canVote: phase === "VOTING_OPEN",
    canAnnounceResult: phase === "VOTING_ENDED",
    votesVisible: phase === "COMPLETED",
    openedByName: cycle.openedByName ?? null,
    updatedAt: cycle.updatedAt ? cycle.updatedAt.toISOString() : null,
  };
}

function validateWindowExtendDate(
  startAt: Date,
  currentEndAt: Date,
  closedAt: Date | null,
  newEndDateStr: string,
  windowLabel: string,
  now: Date
): Date {
  const newEndAt = parseIstBoundaryEnd(newEndDateStr);
  if (newEndAt.getTime() < startAt.getTime()) {
    throw new Error(`Extended ${windowLabel} end date must be on or after the start date.`);
  }
  if (!closedAt && newEndAt.getTime() <= currentEndAt.getTime()) {
    throw new Error(`Extended ${windowLabel} end date must be later than the current end date.`);
  }
  if (newEndAt.getTime() <= now.getTime()) {
    throw new Error(`Extended ${windowLabel} end date must keep the window open past today.`);
  }
  return newEndAt;
}

/**
 * Validates extending the nomination window and returns the revised IST end timestamp.
 */
export function validateNominationWindowExtend(
  cycle: AwardCycleRecord,
  newEndDateStr: string,
  now: Date = new Date()
): Date {
  const state = evaluateAwardCycleState(cycle, cycle.academicYear, false, now);
  if (!state.canExtendNomination) {
    throw new Error(
      "Nomination window is permanently locked once voting has started or completed."
    );
  }
  return validateWindowExtendDate(
    cycle.nominationStartAt,
    cycle.nominationEndAt,
    cycle.nominationClosedAt,
    newEndDateStr,
    "nomination",
    now
  );
}

/**
 * Validates extending the voting window and returns the revised IST end timestamp.
 */
export function validateVotingWindowExtend(
  cycle: AwardCycleRecord,
  newEndDateStr: string,
  now: Date = new Date()
): Date {
  const state = evaluateAwardCycleState(cycle, cycle.academicYear, false, now);
  if (!state.canExtendVoting || !cycle.votingStartAt || !cycle.votingEndAt) {
    throw new Error("Voting window cannot be extended in the current phase.");
  }
  return validateWindowExtendDate(
    cycle.votingStartAt,
    cycle.votingEndAt,
    cycle.votingClosedAt,
    newEndDateStr,
    "voting",
    now
  );
}

/**
 * Enforces coordinator-only, cell-matching, and open-window constraints for submitting nominations.
 */
export function validateCoordinatorNominationContext(
  actor: NominationActorContext,
  requestedCellId: number,
  cycleState: AwardCycleDTO
): void {
  if (actor.role !== Role.CELL_COORDINATOR) {
    throw new Error(
      "Only Cell Coordinators can nominate alumni. HODs govern the nomination window and voting round."
    );
  }

  if (!actor.cellId || actor.cellId !== requestedCellId) {
    throw new Error("Cell Coordinators can only submit nominations for their own assigned cell.");
  }

  if (cycleState.phase === "NOT_CONFIGURED") {
    throw new Error(
      `Nominations for academic year ${cycleState.academicYear} have not been opened by the HOD yet.`
    );
  }

  if (cycleState.phase === "NOMINATION_SCHEDULED") {
    throw new Error(
      `The nomination window for ${cycleState.academicYear} is scheduled to open on ${
        cycleState.nominationStartAt?.slice(0, 10) ?? "the configured start date"
      }.`
    );
  }

  if (cycleState.phase === "NOMINATION_ENDED") {
    throw new Error(
      `The nomination window for ${cycleState.academicYear} has ended. Ask the HOD to extend the deadline or open voting.`
    );
  }

  if (
    cycleState.phase === "VOTING_SCHEDULED" ||
    cycleState.phase === "VOTING_OPEN" ||
    cycleState.phase === "VOTING_ENDED" ||
    cycleState.phase === "COMPLETED"
  ) {
    throw new Error(
      `Nominations for ${cycleState.academicYear} are locked because the award cycle has progressed past the nomination stage.`
    );
  }
}

export class AwardVoteTieError extends Error {
  readonly tiedNominationIds: number[];

  constructor(maxVotes: number, tiedNominationIds: number[]) {
    super(
      `There is a tie (${maxVotes} votes each) among top finalists. Select one of the tied finalists to announce the winner.`
    );
    this.name = "AwardVoteTieError";
    this.tiedNominationIds = tiedNominationIds;
  }
}

/**
 * Determines the winning finalist from tallied ballots (auto-picks clear leader, requires explicit pick on ties).
 */
export function resolveVotingWinner<T extends { nominationId: number; voteCount: number }>(
  finalists: T[],
  selectedWinnerId?: number
): { winner: T; wasTie: boolean } {
  if (finalists.length === 0) {
    throw new Error("No shortlisted finalists exist to announce a winner.");
  }

  const maxVotes = finalists.reduce((max, item) => Math.max(max, item.voteCount), 0);
  if (maxVotes === 0) {
    throw new Error(
      "Cannot announce result because no staff votes have been cast yet. Extend the voting window so staff can vote."
    );
  }

  const leaders = finalists.filter((item) => item.voteCount === maxVotes);
  if (leaders.length === 1) {
    return { winner: leaders[0], wasTie: false };
  }

  const explicitLeader =
    selectedWinnerId !== undefined
      ? leaders.find((item) => item.nominationId === selectedWinnerId)
      : undefined;

  if (!explicitLeader) {
    throw new AwardVoteTieError(
      maxVotes,
      leaders.map((item) => item.nominationId)
    );
  }

  return { winner: explicitLeader, wasTie: true };
}
