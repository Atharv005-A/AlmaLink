import { describe, it, expect } from "vitest";
import {
  announceAwardResultSchema,
  castAwardVoteSchema,
  closeNominationWindowSchema,
  closeVotingWindowSchema,
  createAwardNominationSchema,
  extendNominationWindowSchema,
  extendVotingWindowSchema,
  openNominationWindowSchema,
  openVotingWindowSchema,
} from "../shared/src/schemas/activity.schema.js";
import { AwardCycleStatus, Role } from "../shared/src/enums/index.js";
import {
  AwardVoteTieError,
  evaluateAwardCycleState,
  parseIstBoundaryEnd,
  parseIstBoundaryStart,
  resolveVotingWinner,
  validateCoordinatorNominationContext,
  validateNominationWindowExtend,
  validateVotingWindowExtend,
} from "../server/src/utils/award-cycle.js";

describe("Awards & Nominations Schemas (Module 7)", () => {
  const validNomination = {
    academicYear: "2026-27",
    cellId: 1,
    alumniId: 42,
    justification:
      "Conducted 4 high-impact guest lectures on scalable cloud systems and mentored 12 student capstone projects with excellence.",
  };

  it("should validate a correct award nomination payload", () => {
    const result = createAwardNominationSchema.safeParse(validNomination);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.academicYear).toBe("2026-27");
      expect(result.data.cellId).toBe(1);
    }
  });

  it("should reject invalid academic year format", () => {
    const result = createAwardNominationSchema.safeParse({
      ...validNomination,
      academicYear: "2026-2027",
    });
    expect(result.success).toBe(false);
  });

  it("should reject justification that is too short", () => {
    const result = createAwardNominationSchema.safeParse({
      ...validNomination,
      justification: "Good alumnus.",
    });
    expect(result.success).toBe(false);
  });

  it("should validate a correct staff vote payload", () => {
    const validVote = {
      nominationId: 15,
      academicYear: "2026-27",
    };
    const result = castAwardVoteSchema.safeParse(validVote);
    expect(result.success).toBe(true);
  });

  it("should reject invalid vote with negative nominationId", () => {
    const result = castAwardVoteSchema.safeParse({
      nominationId: -1,
      academicYear: "2026-27",
    });
    expect(result.success).toBe(false);
  });

  it("should validate openNominationWindowSchema when end date is on or after start date", () => {
    const result = openNominationWindowSchema.safeParse({
      academicYear: "2026-27",
      nominationStartAt: "2026-12-15",
      nominationEndAt: "2026-12-22",
      message: "Please nominate outstanding alumni from your cell.",
    });
    expect(result.success).toBe(true);
  });

  it("should reject openNominationWindowSchema when end date is before start date", () => {
    const result = openNominationWindowSchema.safeParse({
      academicYear: "2026-27",
      nominationStartAt: "2026-12-22",
      nominationEndAt: "2026-12-15",
    });
    expect(result.success).toBe(false);
  });

  it("should validate voting window schemas and reject shortlist over 5 or invalid dates", () => {
    expect(
      extendNominationWindowSchema.safeParse({
        academicYear: "2026-27",
        nominationEndAt: "2026-12-28",
      }).success
    ).toBe(true);

    expect(closeNominationWindowSchema.safeParse({ academicYear: "2026-27" }).success).toBe(true);
    expect(closeVotingWindowSchema.safeParse({ academicYear: "2026-27" }).success).toBe(true);

    expect(
      openVotingWindowSchema.safeParse({
        academicYear: "2026-27",
        votingStartAt: "2026-12-20",
        votingEndAt: "2026-12-25",
        shortlistNominationIds: [1, 2, 3],
      }).success
    ).toBe(true);

    expect(
      openVotingWindowSchema.safeParse({
        academicYear: "2026-27",
        votingStartAt: "2026-12-25",
        votingEndAt: "2026-12-20",
      }).success
    ).toBe(false);

    expect(
      openVotingWindowSchema.safeParse({
        academicYear: "2026-27",
        votingStartAt: "2026-12-20",
        votingEndAt: "2026-12-25",
        shortlistNominationIds: [1, 2, 3, 4, 5, 6],
      }).success
    ).toBe(false);

    expect(
      extendVotingWindowSchema.safeParse({
        academicYear: "2026-27",
        votingEndAt: "2026-12-30",
      }).success
    ).toBe(true);

    expect(
      announceAwardResultSchema.safeParse({
        academicYear: "2026-27",
        winnerNominationId: 3,
      }).success
    ).toBe(true);
  });
});

describe("Award Cycle Governance, Blind Voting & Tie Resolution (Module 7)", () => {
  const nomStartAt = parseIstBoundaryStart("2026-12-10");
  const nomEndAt = parseIstBoundaryEnd("2026-12-15");
  const voteStartAt = parseIstBoundaryStart("2026-12-18");
  const voteEndAt = parseIstBoundaryEnd("2026-12-22");

  const baseCycle = {
    cycleId: 1,
    academicYear: "2026-27",
    nominationStartAt: nomStartAt,
    nominationEndAt: nomEndAt,
    nominationClosedAt: null,
    votingStartAt: null,
    votingEndAt: null,
    votingClosedAt: null,
    resultAnnouncedAt: null,
    status: AwardCycleStatus.NOMINATION_OPEN,
    openedByName: "Dr. Anjali Joshi",
    updatedAt: nomStartAt,
  };

  it("reports NOT_CONFIGURED and locks voting & nominations initially", () => {
    const state = evaluateAwardCycleState(null, "2026-27", false);
    expect(state.phase).toBe("NOT_CONFIGURED");
    expect(state.canNominate).toBe(false);
    expect(state.canCloseNomination).toBe(false);
    expect(state.canOpenVoting).toBe(false);
    expect(state.canVote).toBe(false);
    expect(state.votesVisible).toBe(false);
  });

  it("transitions cleanly across nomination, close, voting, extend, blind tally, and completed phases", () => {
    const beforeNom = new Date("2026-12-09T12:00:00.000+05:30");
    const scheduledNom = evaluateAwardCycleState(baseCycle, "2026-27", false, beforeNom);
    expect(scheduledNom.phase).toBe("NOMINATION_SCHEDULED");
    expect(scheduledNom.canCloseNomination).toBe(true);
    expect(scheduledNom.canOpenVoting).toBe(false);

    const duringNom = new Date("2026-12-12T10:00:00.000+05:30");
    const openNom = evaluateAwardCycleState(baseCycle, "2026-27", false, duringNom);
    expect(openNom.phase).toBe("NOMINATION_OPEN");
    expect(openNom.canNominate).toBe(true);
    expect(openNom.canCloseNomination).toBe(true);
    expect(openNom.canOpenVoting).toBe(false);
    expect(openNom.votesVisible).toBe(false);

    // Early close immediately unlocks opening voting window
    const closedNomEarly = evaluateAwardCycleState(
      { ...baseCycle, nominationClosedAt: duringNom },
      "2026-27",
      false,
      duringNom
    );
    expect(closedNomEarly.phase).toBe("NOMINATION_ENDED");
    expect(closedNomEarly.canNominate).toBe(false);
    expect(closedNomEarly.canOpenVoting).toBe(true);
    expect(closedNomEarly.canExtendNomination).toBe(true);

    // Opening voting schedules voting & permanently locks nominations
    const beforeVote = new Date("2026-12-17T10:00:00.000+05:30");
    const scheduledVote = evaluateAwardCycleState(
      {
        ...baseCycle,
        nominationClosedAt: duringNom,
        votingStartAt: voteStartAt,
        votingEndAt: voteEndAt,
        status: AwardCycleStatus.VOTING_OPEN,
      },
      "2026-27",
      false,
      beforeVote
    );
    expect(scheduledVote.phase).toBe("VOTING_SCHEDULED");
    expect(scheduledVote.canExtendNomination).toBe(false);
    expect(scheduledVote.canCloseVoting).toBe(true);
    expect(scheduledVote.canVote).toBe(false);
    expect(scheduledVote.votesVisible).toBe(false);

    // Blind voting while open
    const duringVote = new Date("2026-12-20T10:00:00.000+05:30");
    const openVote = evaluateAwardCycleState(
      {
        ...baseCycle,
        votingStartAt: voteStartAt,
        votingEndAt: voteEndAt,
        status: AwardCycleStatus.VOTING_OPEN,
      },
      "2026-27",
      false,
      duringVote
    );
    expect(openVote.phase).toBe("VOTING_OPEN");
    expect(openVote.canVote).toBe(true);
    expect(openVote.canCloseVoting).toBe(true);
    expect(openVote.canAnnounceResult).toBe(false);
    expect(openVote.votesVisible).toBe(false);

    // Early voting close unlocks Announce Result while keeping tallies hidden
    const endedVote = evaluateAwardCycleState(
      {
        ...baseCycle,
        votingStartAt: voteStartAt,
        votingEndAt: voteEndAt,
        votingClosedAt: duringVote,
        status: AwardCycleStatus.VOTING_OPEN,
      },
      "2026-27",
      false,
      duringVote
    );
    expect(endedVote.phase).toBe("VOTING_ENDED");
    expect(endedVote.canVote).toBe(false);
    expect(endedVote.canExtendVoting).toBe(true);
    expect(endedVote.canAnnounceResult).toBe(true);
    expect(endedVote.votesVisible).toBe(false);

    // Only COMPLETED reveals votes
    const completed = evaluateAwardCycleState(
      {
        ...baseCycle,
        votingStartAt: voteStartAt,
        votingEndAt: voteEndAt,
        resultAnnouncedAt: duringVote,
        status: AwardCycleStatus.COMPLETED,
      },
      "2026-27",
      true,
      duringVote
    );
    expect(completed.phase).toBe("COMPLETED");
    expect(completed.votesVisible).toBe(true);
    expect(completed.canAnnounceResult).toBe(false);
  });

  it("validates extending nomination and voting dates (including re-opening after early close)", () => {
    const afterNomEnd = new Date("2026-12-16T09:00:00.000+05:30");
    expect(validateNominationWindowExtend(baseCycle, "2026-12-20", afterNomEnd).getTime()).toBe(
      parseIstBoundaryEnd("2026-12-20").getTime()
    );
    expect(() => validateNominationWindowExtend(baseCycle, "2026-12-15", afterNomEnd)).toThrow(
      /later than the current end date/i
    );

    const closedEarlyCycle = {
      ...baseCycle,
      nominationClosedAt: new Date("2026-12-12T10:00:00.000+05:30"),
    };
    const reopenDate = new Date("2026-12-12T12:00:00.000+05:30");
    expect(
      validateNominationWindowExtend(closedEarlyCycle, "2026-12-14", reopenDate).getTime()
    ).toBe(parseIstBoundaryEnd("2026-12-14").getTime());

    const votingCycle = {
      ...baseCycle,
      status: AwardCycleStatus.VOTING_OPEN,
      votingStartAt: voteStartAt,
      votingEndAt: voteEndAt,
    };
    const afterVoteEnd = new Date("2026-12-23T09:00:00.000+05:30");
    expect(validateVotingWindowExtend(votingCycle, "2026-12-27", afterVoteEnd).getTime()).toBe(
      parseIstBoundaryEnd("2026-12-27").getTime()
    );
  });

  it("allows only matching Cell Coordinator during open window and locks once voting starts", () => {
    const duringWindow = new Date("2026-12-12T10:00:00.000+05:30");
    const openState = evaluateAwardCycleState(baseCycle, "2026-27", false, duringWindow);

    expect(() =>
      validateCoordinatorNominationContext(
        { userId: 10, role: Role.COLLEGE_ADMIN, cellId: null },
        1,
        openState
      )
    ).toThrow(/Only Cell Coordinators/i);

    expect(() =>
      validateCoordinatorNominationContext(
        { userId: 11, role: Role.CELL_COORDINATOR, cellId: 2 },
        1,
        openState
      )
    ).toThrow(/own assigned cell/i);

    expect(() =>
      validateCoordinatorNominationContext(
        { userId: 11, role: Role.CELL_COORDINATOR, cellId: 1 },
        1,
        openState
      )
    ).not.toThrow();

    const votingState = evaluateAwardCycleState(
      {
        ...baseCycle,
        votingStartAt: voteStartAt,
        votingEndAt: voteEndAt,
        status: AwardCycleStatus.VOTING_OPEN,
      },
      "2026-27",
      false,
      new Date("2026-12-20T10:00:00.000+05:30")
    );
    expect(() =>
      validateCoordinatorNominationContext(
        { userId: 11, role: Role.CELL_COORDINATOR, cellId: 1 },
        1,
        votingState
      )
    ).toThrow(/locked/i);
  });

  it("auto-selects top vote-getter and requires explicit tie-break only on ties", () => {
    expect(() =>
      resolveVotingWinner([
        { nominationId: 1, voteCount: 0 },
        { nominationId: 2, voteCount: 0 },
      ])
    ).toThrow(/no staff votes/i);

    const clearOutcome = resolveVotingWinner([
      { nominationId: 1, voteCount: 4 },
      { nominationId: 2, voteCount: 7 },
      { nominationId: 3, voteCount: 2 },
    ]);
    expect(clearOutcome.winner.nominationId).toBe(2);
    expect(clearOutcome.wasTie).toBe(false);

    const tiedCandidates = [
      { nominationId: 1, voteCount: 5 },
      { nominationId: 2, voteCount: 5 },
      { nominationId: 3, voteCount: 2 },
    ];
    expect(() => resolveVotingWinner(tiedCandidates)).toThrow(AwardVoteTieError);

    const brokenTie = resolveVotingWinner(tiedCandidates, 2);
    expect(brokenTie.winner.nominationId).toBe(2);
    expect(brokenTie.wasTie).toBe(true);
  });
});
