/**
 * awards.service.ts
 * -------------------------------------------------
 * Business logic layer for Module 7:
 * Private Leaderboard, Seasonal Award Nominations & Staff Voting
 *
 * Requirements & Constraints:
 *  - Internal private leaderboard strictly for college staff (Admin + Coordinators).
 *  - Points aggregated from verified participations.
 *  - Coordinators can nominate up to 3 cell contributors per academic year.
 *  - College Administration curates Top 5 Shortlist Draft.
 *  - Staff voting round (1 vote per staff member per academic year).
 *  - Winner confirmation & IMCC branded certificate generation metadata.
 * -------------------------------------------------
 */

import { prisma } from "../config/prisma.js";
import {
  AwardCycleService,
  mapAwardNominationDTO,
  NOMINATION_INCLUDE,
} from "./award-cycle.service.js";
import {
  NominationActorContext,
  validateCoordinatorNominationContext,
} from "../utils/award-cycle.js";
import {
  AwardNominationDTO,
  AwardNominationStatus,
  CastAwardVoteInput,
  CreateAwardNominationInput,
  getAcademicYearDateRange,
  LeaderboardEntryDTO,
} from "@almalink/shared";

export class AwardsService {
  /**
   * Retrieves private internal leaderboard aggregated from verified participations.
   */
  static async getLeaderboard(filters: {
    academicYear?: string;
    cellId?: number;
    batch?: number;
  }): Promise<LeaderboardEntryDTO[]> {
    const academicRange = getAcademicYearDateRange(filters.academicYear);
    const activityWhere = {
      ...(filters.cellId ? { cellId: filters.cellId } : {}),
      ...(academicRange
        ? {
            startAt: {
              gte: academicRange.start,
              lte: academicRange.end,
            },
          }
        : {}),
    };

    // Fetch all verified attended participations (excluding rejected dual sign-off entries)
    const participations = await prisma.participation.findMany({
      where: {
        attended: true,
        verifiedAt: { not: null },
        completionStatus: { not: "REJECTED" },
        ...(Object.keys(activityWhere).length > 0 ? { activity: activityWhere } : {}),
        ...(filters.batch
          ? {
              alumni: {
                graduationYear: filters.batch,
              },
            }
          : {}),
      },
      include: {
        activity: {
          select: {
            activityId: true,
            title: true,
            startAt: true,
            cell: {
              select: {
                cellId: true,
                name: true,
              },
            },
          },
        },
        alumni: {
          select: {
            alumniId: true,
            graduationYear: true,
            program: true,
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // Aggregate by alumniId
    const alumniMap = new Map<
      number,
      {
        alumniId: number;
        alumniName: string;
        email?: string;
        graduationYear?: number;
        program?: string;
        cellCounts: Map<string, number>;
        totalPoints: number;
        activitiesCount: number;
        activities: {
          activityId: number;
          activityTitle: string;
          role: string;
          pointsAwarded: number;
          attendedAt?: string;
          cellName?: string;
        }[];
      }
    >();

    for (const p of participations) {
      let entry = alumniMap.get(p.alumniId);
      if (!entry) {
        entry = {
          alumniId: p.alumniId,
          alumniName: p.alumni.user.fullName,
          email: p.alumni.user.email,
          graduationYear: p.alumni.graduationYear,
          program: p.alumni.program,
          cellCounts: new Map<string, number>(),
          totalPoints: 0,
          activitiesCount: 0,
          activities: [],
        };
        alumniMap.set(p.alumniId, entry);
      }

      entry.totalPoints += p.pointsAwarded;
      entry.activitiesCount += 1;

      const cellName = p.activity.cell?.name || "General";
      entry.cellCounts.set(cellName, (entry.cellCounts.get(cellName) || 0) + 1);

      entry.activities.push({
        activityId: p.activityId,
        activityTitle: p.activity.title,
        role: p.role,
        pointsAwarded: p.pointsAwarded,
        attendedAt: p.verifiedAt ? p.verifiedAt.toISOString() : undefined,
        cellName,
      });
    }

    // Sort descending by totalPoints
    const sorted = Array.from(alumniMap.values()).sort(
      (a, b) => b.totalPoints - a.totalPoints || b.activitiesCount - a.activitiesCount
    );

    // Format with rank and determine primaryCellName
    const leaderboard: LeaderboardEntryDTO[] = sorted.map((entry, index) => {
      let primaryCell = "General";
      let maxCount = 0;
      entry.cellCounts.forEach((count, name) => {
        if (count > maxCount) {
          maxCount = count;
          primaryCell = name;
        }
      });

      return {
        rank: index + 1,
        alumniId: entry.alumniId,
        alumniName: entry.alumniName,
        email: entry.email,
        graduationYear: entry.graduationYear,
        program: entry.program,
        primaryCellName: primaryCell,
        activitiesCount: entry.activitiesCount,
        totalPoints: entry.totalPoints,
        activities: entry.activities,
      };
    });

    return leaderboard;
  }

  /**
   * Retrieves nominations for an academic year and optional cell filter (hides vote counts until result announcement).
   */
  static async getNominations(filters: {
    academicYear?: string;
    cellId?: number;
  }): Promise<AwardNominationDTO[]> {
    const nominations = await prisma.awardNomination.findMany({
      where: {
        ...(filters.academicYear ? { academicYear: filters.academicYear } : {}),
        ...(filters.cellId ? { cellId: filters.cellId } : {}),
      },
      include: NOMINATION_INCLUDE,
      orderBy: {
        createdAt: "desc",
      },
    });

    const uniqueYears = Array.from(new Set(nominations.map((n) => n.academicYear)));
    const visibilityByYear = new Map<string, boolean>();
    await Promise.all(
      uniqueYears.map(async (year) => {
        const state = await AwardCycleService.getCycle(year);
        visibilityByYear.set(year, state.votesVisible);
      })
    );

    return nominations.map((n) =>
      mapAwardNominationDTO(n, visibilityByYear.get(n.academicYear) ?? false)
    );
  }

  /**
   * Submits an award nomination by a Cell Coordinator during an open nomination window (max 3 per cell per year).
   */
  static async createNomination(
    input: CreateAwardNominationInput,
    actor: NominationActorContext
  ): Promise<AwardNominationDTO> {
    const cycleState = await AwardCycleService.getCycle(input.academicYear);
    validateCoordinatorNominationContext(actor, input.cellId, cycleState);

    // 1. Verify coordinator cell nomination quota (maximum 3 per academic year)
    const existingCount = await prisma.awardNomination.count({
      where: {
        cellId: input.cellId,
        academicYear: input.academicYear,
      },
    });

    if (existingCount >= 3) {
      throw new Error(
        `Nomination quota reached. Each cell may nominate a maximum of 3 alumni for academic year ${input.academicYear}.`
      );
    }

    // 2. Check duplicate nomination in this cell
    const existing = await prisma.awardNomination.findUnique({
      where: {
        cellId_alumniId_academicYear: {
          cellId: input.cellId,
          alumniId: input.alumniId,
          academicYear: input.academicYear,
        },
      },
    });

    if (existing) {
      throw new Error(
        "This alumnus has already been nominated by this cell for the selected academic year."
      );
    }

    // 3. Create nomination record
    const created = await prisma.awardNomination.create({
      data: {
        academicYear: input.academicYear,
        cellId: input.cellId,
        alumniId: input.alumniId,
        nominatedById: actor.userId,
        justification: input.justification,
        status: AwardNominationStatus.SUBMITTED,
      },
      include: NOMINATION_INCLUDE,
    });

    return mapAwardNominationDTO(created, false);
  }

  /**
   * Retrieves the top shortlist (up to 5) for staff voting (vote counts hidden until result announcement).
   */
  static async getShortlist(academicYear: string): Promise<AwardNominationDTO[]> {
    const [cycleState, shortlisted] = await Promise.all([
      AwardCycleService.getCycle(academicYear),
      prisma.awardNomination.findMany({
        where: {
          academicYear,
          status: { in: [AwardNominationStatus.SHORTLISTED, AwardNominationStatus.WINNER] },
        },
        include: NOMINATION_INCLUDE,
        orderBy: {
          createdAt: "asc",
        },
        take: 5,
      }),
    ]);

    if (shortlisted.length === 0) {
      const topDraft = await prisma.awardNomination.findMany({
        where: { academicYear },
        include: NOMINATION_INCLUDE,
        orderBy: {
          createdAt: "desc",
        },
        take: 5,
      });

      return topDraft.map((n) => mapAwardNominationDTO(n, cycleState.votesVisible));
    }

    return shortlisted.map((n) => mapAwardNominationDTO(n, cycleState.votesVisible));
  }

  /**
   * Sets the top 5 finalists to SHORTLISTED status before voting begins.
   */
  static async updateShortlist(
    academicYear: string,
    nominationIds: number[]
  ): Promise<AwardNominationDTO[]> {
    await AwardCycleService.applyShortlistSelection(academicYear, nominationIds);
    return this.getShortlist(academicYear);
  }

  /**
   * Casts a vote during the open voting window (1 vote per staff member per academic year).
   */
  static async castVote(
    input: CastAwardVoteInput,
    voterId: number
  ): Promise<{ voteId: number; message: string }> {
    const cycleState = await AwardCycleService.getCycle(input.academicYear);
    if (!cycleState.canVote) {
      throw new Error(
        cycleState.phase === "VOTING_SCHEDULED"
          ? `Voting window opens on ${cycleState.votingStartAt?.slice(0, 10) ?? "the configured date"}.`
          : cycleState.phase === "VOTING_ENDED"
            ? "The voting window has closed. Wait for the HOD to extend the deadline or announce the result."
            : cycleState.phase === "COMPLETED"
              ? `Voting for ${input.academicYear} has already closed and the winner has been announced.`
              : `Voting window for ${input.academicYear} is locked until nominations finish and the HOD opens voting.`
      );
    }

    // 1. Check if voter already voted in this academic year
    const existingVote = await prisma.awardVote.findUnique({
      where: {
        voterId_academicYear: {
          voterId,
          academicYear: input.academicYear,
        },
      },
    });

    if (existingVote) {
      throw new Error(
        `You have already cast your ballot for the ${input.academicYear} Annual Alumni of the Year Award.`
      );
    }

    // 2. Validate nomination exists in this academic year
    const nomination = await prisma.awardNomination.findUnique({
      where: { nominationId: input.nominationId },
    });

    if (!nomination || nomination.academicYear !== input.academicYear) {
      throw new Error("Target award nomination not found for this academic year.");
    }

    const shortlistedCount = await prisma.awardNomination.count({
      where: {
        academicYear: input.academicYear,
        status: AwardNominationStatus.SHORTLISTED,
      },
    });

    if (shortlistedCount > 0 && nomination.status !== AwardNominationStatus.SHORTLISTED) {
      throw new Error("Votes can only be cast for shortlisted award finalists.");
    }

    // 3. Create vote
    const vote = await prisma.awardVote.create({
      data: {
        nominationId: input.nominationId,
        voterId,
        academicYear: input.academicYear,
      },
    });

    return {
      voteId: vote.voteId,
      message: "Vote recorded successfully. Thank you for voting!",
    };
  }

  /**
   * Checks voting eligibility & current voting tally for a staff member.
   */
  static async getVotingStatus(
    academicYear: string,
    voterId: number
  ): Promise<{
    hasVoted: boolean;
    votedNominationId?: number;
    shortlist: AwardNominationDTO[];
  }> {
    const existingVote = await prisma.awardVote.findUnique({
      where: {
        voterId_academicYear: {
          voterId,
          academicYear,
        },
      },
    });

    const shortlist = await this.getShortlist(academicYear);

    return {
      hasVoted: !!existingVote,
      votedNominationId: existingVote?.nominationId,
      shortlist,
    };
  }

  /**
   * Confirms a winner via legacy endpoint while keeping cycle completion & notifications intact.
   */
  static async confirmWinner(
    nominationId: number,
    adminUserId: number,
    clientOrigin = "http://localhost:5173"
  ): Promise<AwardNominationDTO> {
    const nomination = await prisma.awardNomination.findUnique({
      where: { nominationId },
      select: { academicYear: true },
    });

    if (!nomination) {
      throw new Error("Nomination not found.");
    }

    const res = await AwardCycleService.announceResult(
      { academicYear: nomination.academicYear, winnerNominationId: nominationId },
      adminUserId,
      clientOrigin
    );
    return res.winner;
  }

  /**
   * Retrieves winner for an academic year (with revealed vote count).
   */
  static async getWinner(academicYear: string): Promise<AwardNominationDTO | null> {
    const winner = await prisma.awardNomination.findFirst({
      where: {
        academicYear,
        status: AwardNominationStatus.WINNER,
      },
      include: NOMINATION_INCLUDE,
    });

    if (!winner) return null;

    return mapAwardNominationDTO(winner, true);
  }
}
