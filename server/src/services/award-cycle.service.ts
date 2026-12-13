/**
 * award-cycle.service.ts
 * -------------------------------------------------
 * Governance lifecycle service for Module 7:
 * Nomination Window, Blind Voting Window, Tie Resolution & Staff Broadcasts.
 * -------------------------------------------------
 */

import { prisma } from "../config/prisma.js";
import { EmailService, AwardCycleEmailEventType } from "./email.service.js";
import {
  AwardVoteTieError,
  evaluateAwardCycleState,
  parseIstBoundaryEnd,
  parseIstBoundaryStart,
  resolveVotingWinner,
  validateNominationWindowExtend,
  validateVotingWindowExtend,
} from "../utils/award-cycle.js";
import {
  AnnounceAwardResultInput,
  AwardCycleDTO,
  AwardCycleStatus,
  AwardNominationDTO,
  AwardNominationStatus,
  CloseNominationWindowInput,
  CloseVotingWindowInput,
  ExtendNominationWindowInput,
  ExtendVotingWindowInput,
  OpenNominationWindowInput,
  OpenVotingWindowInput,
  Role,
} from "@almalink/shared";

export const NOMINATION_INCLUDE = {
  cell: { select: { name: true } },
  alumni: {
    select: {
      enrollmentNo: true,
      program: true,
      graduationYear: true,
      user: { select: { fullName: true } },
    },
  },
  nominatedBy: { select: { fullName: true } },
  votes: { select: { voteId: true } },
} as const;

export interface NominationWithRelations {
  nominationId: number;
  academicYear: string;
  cellId: number;
  cell: { name: string };
  alumniId: number;
  alumni: {
    enrollmentNo: string;
    program: string;
    graduationYear: number;
    user: { fullName: string };
  };
  nominatedById: number;
  nominatedBy: { fullName: string };
  justification: string;
  status: string;
  certificateUrl: string | null;
  votes: { voteId: number }[];
  createdAt: Date;
}

/**
 * Maps a persisted AwardNomination record to DTO, stripping voteCount unless blind voting is concluded.
 */
export function mapAwardNominationDTO(
  n: NominationWithRelations,
  votesVisible: boolean
): AwardNominationDTO {
  return {
    nominationId: n.nominationId,
    academicYear: n.academicYear,
    cellId: n.cellId,
    cellName: n.cell.name,
    alumniId: n.alumniId,
    alumniName: n.alumni.user.fullName,
    enrollmentNo: n.alumni.enrollmentNo,
    program: n.alumni.program,
    graduationYear: n.alumni.graduationYear,
    nominatedBy: n.nominatedById,
    nominatorName: n.nominatedBy.fullName,
    justification: n.justification,
    status: n.status as AwardNominationStatus,
    certificateUrl: n.certificateUrl,
    voteCount: votesVisible ? n.votes.length : null,
    createdAt: n.createdAt.toISOString(),
  };
}

export class AwardCycleService {
  private static toCycleRecord(cycle: {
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
    openedBy?: { fullName: string } | null;
    updatedAt?: Date | null;
  }) {
    return {
      cycleId: cycle.cycleId,
      academicYear: cycle.academicYear,
      nominationStartAt: cycle.nominationStartAt,
      nominationEndAt: cycle.nominationEndAt,
      nominationClosedAt: cycle.nominationClosedAt,
      votingStartAt: cycle.votingStartAt,
      votingEndAt: cycle.votingEndAt,
      votingClosedAt: cycle.votingClosedAt,
      resultAnnouncedAt: cycle.resultAnnouncedAt,
      status: cycle.status,
      openedByName: cycle.openedBy?.fullName ?? null,
      updatedAt: cycle.updatedAt ?? null,
    };
  }

  private static async loadCycleContext(academicYear: string, adminUserId: number) {
    const [existing, winnerCount, hod] = await Promise.all([
      prisma.awardCycle.findUnique({ where: { academicYear } }),
      prisma.awardNomination.count({
        where: { academicYear, status: AwardNominationStatus.WINNER },
      }),
      prisma.user.findUnique({
        where: { userId: adminUserId },
        select: { fullName: true },
      }),
    ]);

    return {
      existing,
      hasWinner: winnerCount > 0,
      hodName: hod?.fullName || "HOD / College Administration",
    };
  }

  private static async recordAudit(
    userId: number,
    action: string,
    entityType: string,
    entityId: number,
    details: Record<string, unknown>
  ): Promise<void> {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        details: JSON.stringify(details),
        ipAddress: "127.0.0.1",
      },
    });
  }

  /**
   * Retrieves the current Annual Awards cycle window & phase metadata for an academic year.
   */
  static async getCycle(academicYear: string): Promise<AwardCycleDTO> {
    const [cycle, winnerCount] = await Promise.all([
      prisma.awardCycle.findUnique({
        where: { academicYear },
        include: {
          openedBy: { select: { fullName: true } },
        },
      }),
      prisma.awardNomination.count({
        where: { academicYear, status: AwardNominationStatus.WINNER },
      }),
    ]);

    return evaluateAwardCycleState(
      cycle ? this.toCycleRecord(cycle) : null,
      academicYear,
      winnerCount > 0
    );
  }

  /**
   * Persists shortlist finalist selections (max 5) before voting begins.
   */
  static async applyShortlistSelection(
    academicYear: string,
    nominationIds: number[]
  ): Promise<void> {
    if (nominationIds.length > 5) {
      throw new Error("Shortlist draft cannot exceed 5 nominees.");
    }

    const cycleState = await this.getCycle(academicYear);
    if (
      cycleState.phase === "VOTING_SCHEDULED" ||
      cycleState.phase === "VOTING_OPEN" ||
      cycleState.phase === "VOTING_ENDED" ||
      cycleState.phase === "COMPLETED"
    ) {
      throw new Error("Shortlist is locked once the voting window has opened or completed.");
    }

    await prisma.awardNomination.updateMany({
      where: {
        academicYear,
        status: AwardNominationStatus.SHORTLISTED,
      },
      data: { status: AwardNominationStatus.SUBMITTED },
    });

    await prisma.awardNomination.updateMany({
      where: {
        nominationId: { in: nominationIds },
        academicYear,
      },
      data: { status: AwardNominationStatus.SHORTLISTED },
    });
  }

  private static async notifyStaffRecipients(params: {
    academicYear: string;
    eventType: AwardCycleEmailEventType;
    recipientScope: "COORDINATORS" | "ALL_STAFF";
    windowStartAt?: Date | null;
    windowEndAt?: Date | null;
    hodName: string;
    customMessage?: string | null;
    winnerName?: string | null;
    winnerCellName?: string | null;
    clientOrigin: string;
  }): Promise<number> {
    const allowedRoles =
      params.recipientScope === "ALL_STAFF"
        ? [Role.CELL_COORDINATOR, Role.COLLEGE_ADMIN, Role.SUPER_ADMIN]
        : [Role.CELL_COORDINATOR];

    const recipients = await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        role: { name: { in: allowedRoles } },
      },
      select: {
        userId: true,
        email: true,
        fullName: true,
        role: { select: { name: true } },
        cellCoordinator: {
          select: { cell: { select: { name: true } } },
        },
      },
    });

    if (recipients.length === 0) return 0;

    const startDateLabel = params.windowStartAt
      ? params.windowStartAt.toISOString().slice(0, 10)
      : "";
    const endDateLabel = params.windowEndAt ? params.windowEndAt.toISOString().slice(0, 10) : "";

    const contentByEvent: Record<
      AwardCycleEmailEventType,
      { title: string; message: string; type: "INFO" | "WARNING" | "SUCCESS" }
    > = {
      NOMINATION_OPENED: {
        title: `Award Nominations Open (${params.academicYear})`,
        message: `${params.hodName} opened Alumni Award nominations (${startDateLabel} to ${endDateLabel}). Submit up to 3 alumni for your cell.`,
        type: "INFO",
      },
      NOMINATION_EXTENDED: {
        title: `Nomination Deadline Extended (${params.academicYear})`,
        message: `${params.hodName} extended the Alumni Award nomination deadline to ${endDateLabel}.`,
        type: "WARNING",
      },
      NOMINATION_CLOSED: {
        title: `Nomination Window Closed (${params.academicYear})`,
        message: `${params.hodName} closed the Alumni Award nomination window. Nominations are now locked while finalists prepare for voting.`,
        type: "INFO",
      },
      VOTING_OPENED: {
        title: `Award Voting Window Open (${params.academicYear})`,
        message: `${params.hodName} opened the Annual Alumni Award voting window (${startDateLabel} to ${endDateLabel}). Review finalists and cast your confidential vote.`,
        type: "INFO",
      },
      VOTING_EXTENDED: {
        title: `Voting Deadline Extended (${params.academicYear})`,
        message: `${params.hodName} extended the Annual Alumni Award voting deadline to ${endDateLabel}.`,
        type: "WARNING",
      },
      VOTING_CLOSED: {
        title: `Voting Window Closed (${params.academicYear})`,
        message: `${params.hodName} closed the Annual Alumni Award voting window. Await the official winner announcement.`,
        type: "INFO",
      },
      WINNER_ANNOUNCED: {
        title: `Award Winner Announced (${params.academicYear})`,
        message: `${params.winnerName || "An alumnus"} has won the Annual Alumni Contributor of the Year (${params.academicYear}) award! Check the Leaderboard for details.`,
        type: "SUCCESS",
      },
    };

    const meta = contentByEvent[params.eventType];
    const origin = params.clientOrigin.replace(/\/+$/, "");

    const getRouteForUser = (roleName: string): string => {
      if (params.eventType === "WINNER_ANNOUNCED") {
        return roleName === Role.CELL_COORDINATOR
          ? "/coordinator/leaderboard"
          : "/admin/leaderboard";
      }
      return roleName === Role.CELL_COORDINATOR ? "/coordinator/awards" : "/admin/awards";
    };

    await prisma.notification.createMany({
      data: recipients.map((user) => ({
        userId: user.userId,
        title: meta.title,
        message: meta.message,
        type: meta.type,
        link: getRouteForUser(user.role.name),
      })),
    });

    await Promise.allSettled(
      recipients.map((user) =>
        EmailService.sendAwardCycleNotificationEmail({
          toEmail: user.email,
          toName: user.fullName,
          cellName: user.cellCoordinator?.cell?.name ?? user.role.name.replace("_", " "),
          academicYear: params.academicYear,
          eventType: params.eventType,
          windowStartAt: params.windowStartAt,
          windowEndAt: params.windowEndAt,
          hodName: params.hodName,
          customMessage: params.customMessage,
          winnerName: params.winnerName,
          winnerCellName: params.winnerCellName,
          portalLink: `${origin}${getRouteForUser(user.role.name)}`,
        })
      )
    );

    return recipients.length;
  }

  /**
   * Opens or edits the nomination window dates and notifies all active Cell Coordinators.
   */
  static async openNominationWindow(
    input: OpenNominationWindowInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{ cycle: AwardCycleDTO; notifiedCoordinatorsCount: number }> {
    const nominationStartAt = parseIstBoundaryStart(input.nominationStartAt);
    const nominationEndAt = parseIstBoundaryEnd(input.nominationEndAt);
    if (nominationEndAt.getTime() <= Date.now()) {
      throw new Error("Nomination end date must be today or in the future.");
    }

    const { existing, hasWinner, hodName } = await this.loadCycleContext(
      input.academicYear,
      adminUserId
    );
    if (hasWinner || (existing && existing.status !== AwardCycleStatus.NOMINATION_OPEN)) {
      throw new Error(
        "Nomination window is locked because voting has already opened or a winner has been announced."
      );
    }

    const cycle = await prisma.awardCycle.upsert({
      where: { academicYear: input.academicYear },
      create: {
        academicYear: input.academicYear,
        nominationStartAt,
        nominationEndAt,
        nominationClosedAt: null,
        status: AwardCycleStatus.NOMINATION_OPEN,
        openedById: adminUserId,
      },
      update: {
        nominationStartAt,
        nominationEndAt,
        nominationClosedAt: null,
        openedById: adminUserId,
      },
      include: { openedBy: { select: { fullName: true } } },
    });

    await this.recordAudit(
      adminUserId,
      "AWARD_NOMINATION_WINDOW_OPENED",
      "AwardCycle",
      cycle.cycleId,
      {
        academicYear: input.academicYear,
        nominationStartAt: input.nominationStartAt,
        nominationEndAt: input.nominationEndAt,
      }
    );

    const notifiedCoordinatorsCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "NOMINATION_OPENED",
      recipientScope: "COORDINATORS",
      windowStartAt: nominationStartAt,
      windowEndAt: nominationEndAt,
      hodName,
      customMessage: input.message,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(cycle), input.academicYear, false),
      notifiedCoordinatorsCount,
    };
  }

  /**
   * Closes the nomination window early and unlocks opening the voting window.
   */
  static async closeNominationWindow(
    input: CloseNominationWindowInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{ cycle: AwardCycleDTO; notifiedCoordinatorsCount: number }> {
    const { existing, hasWinner, hodName } = await this.loadCycleContext(
      input.academicYear,
      adminUserId
    );
    if (!existing) {
      throw new Error("Open a nomination window first before closing it.");
    }

    const currentState = evaluateAwardCycleState(
      this.toCycleRecord(existing),
      input.academicYear,
      hasWinner
    );
    if (!currentState.canCloseNomination) {
      throw new Error("Nomination window is already closed or locked.");
    }

    const updated = await prisma.awardCycle.update({
      where: { academicYear: input.academicYear },
      data: { nominationClosedAt: new Date(), openedById: adminUserId },
      include: { openedBy: { select: { fullName: true } } },
    });

    await this.recordAudit(
      adminUserId,
      "AWARD_NOMINATION_WINDOW_CLOSED",
      "AwardCycle",
      updated.cycleId,
      { academicYear: input.academicYear }
    );

    const notifiedCoordinatorsCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "NOMINATION_CLOSED",
      recipientScope: "COORDINATORS",
      windowStartAt: updated.nominationStartAt,
      windowEndAt: updated.nominationClosedAt ?? updated.nominationEndAt,
      hodName,
      customMessage: input.message,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(updated), input.academicYear, false),
      notifiedCoordinatorsCount,
    };
  }

  /**
   * Extends the nomination closing date (also re-opening if closed early) and notifies coordinators.
   */
  static async extendNominationWindow(
    input: ExtendNominationWindowInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{ cycle: AwardCycleDTO; notifiedCoordinatorsCount: number }> {
    const { existing, hasWinner, hodName } = await this.loadCycleContext(
      input.academicYear,
      adminUserId
    );
    if (!existing) {
      throw new Error("Open a nomination window first before extending its closing date.");
    }
    if (hasWinner) {
      throw new Error("Cannot extend nominations because a winner has already been announced.");
    }

    const newEndAt = validateNominationWindowExtend(
      this.toCycleRecord(existing),
      input.nominationEndAt
    );

    const updated = await prisma.awardCycle.update({
      where: { academicYear: input.academicYear },
      data: { nominationEndAt: newEndAt, nominationClosedAt: null, openedById: adminUserId },
      include: { openedBy: { select: { fullName: true } } },
    });

    await this.recordAudit(
      adminUserId,
      "AWARD_NOMINATION_WINDOW_EXTENDED",
      "AwardCycle",
      updated.cycleId,
      {
        academicYear: input.academicYear,
        previousEndAt: existing.nominationEndAt.toISOString(),
        nominationEndAt: input.nominationEndAt,
      }
    );

    const notifiedCoordinatorsCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "NOMINATION_EXTENDED",
      recipientScope: "COORDINATORS",
      windowStartAt: updated.nominationStartAt,
      windowEndAt: updated.nominationEndAt,
      hodName,
      customMessage: input.message,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(updated), input.academicYear, false),
      notifiedCoordinatorsCount,
    };
  }

  /**
   * Opens or edits the blind voting window after nominations end, permanently locking nominations.
   */
  static async openVotingWindow(
    input: OpenVotingWindowInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{ cycle: AwardCycleDTO; notifiedCoordinatorsCount: number }> {
    const votingStartAt = parseIstBoundaryStart(input.votingStartAt);
    const votingEndAt = parseIstBoundaryEnd(input.votingEndAt);
    if (votingEndAt.getTime() <= Date.now()) {
      throw new Error("Voting end date must be today or in the future.");
    }

    const [{ existing, hasWinner, hodName }, totalNominations] = await Promise.all([
      this.loadCycleContext(input.academicYear, adminUserId),
      prisma.awardNomination.count({ where: { academicYear: input.academicYear } }),
    ]);

    if (!existing) {
      throw new Error(
        "Voting window is locked until a nomination window has been opened and completed."
      );
    }

    const currentState = evaluateAwardCycleState(
      this.toCycleRecord(existing),
      input.academicYear,
      hasWinner
    );
    if (currentState.phase === "COMPLETED") {
      throw new Error("Award cycle has already completed with an announced winner.");
    }
    if (currentState.phase === "VOTING_ENDED") {
      throw new Error(
        "Voting window has ended. Extend the voting deadline or announce the result."
      );
    }

    const isEditingOpenVoting =
      currentState.phase === "VOTING_SCHEDULED" || currentState.phase === "VOTING_OPEN";

    if (!currentState.canOpenVoting && !isEditingOpenVoting) {
      throw new Error(
        "Voting window is locked until the nomination window ends or is closed by the HOD."
      );
    }
    if (totalNominations === 0) {
      throw new Error(
        "At least one cell nomination is required before opening voting. Extend the nomination deadline for Cell Coordinators."
      );
    }

    if (!isEditingOpenVoting) {
      if (input.shortlistNominationIds && input.shortlistNominationIds.length > 0) {
        await this.applyShortlistSelection(input.academicYear, input.shortlistNominationIds);
      } else {
        const shortlistedCount = await prisma.awardNomination.count({
          where: { academicYear: input.academicYear, status: AwardNominationStatus.SHORTLISTED },
        });
        if (shortlistedCount === 0) {
          const defaultFinalists = await prisma.awardNomination.findMany({
            where: { academicYear: input.academicYear },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: { nominationId: true },
          });
          await this.applyShortlistSelection(
            input.academicYear,
            defaultFinalists.map((n) => n.nominationId)
          );
        }
      }
    }

    const updated = await prisma.awardCycle.update({
      where: { academicYear: input.academicYear },
      data: {
        status: AwardCycleStatus.VOTING_OPEN,
        votingStartAt,
        votingEndAt,
        votingClosedAt: null,
        openedById: adminUserId,
      },
      include: { openedBy: { select: { fullName: true } } },
    });

    await this.recordAudit(
      adminUserId,
      "AWARD_VOTING_WINDOW_OPENED",
      "AwardCycle",
      updated.cycleId,
      {
        academicYear: input.academicYear,
        votingStartAt: input.votingStartAt,
        votingEndAt: input.votingEndAt,
      }
    );

    const notifiedCoordinatorsCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "VOTING_OPENED",
      recipientScope: "COORDINATORS",
      windowStartAt: updated.votingStartAt,
      windowEndAt: updated.votingEndAt,
      hodName,
      customMessage: input.message,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(updated), input.academicYear, false),
      notifiedCoordinatorsCount,
    };
  }

  /**
   * Extends the voting window closing date (re-opening if closed early) and notifies coordinators.
   */
  static async extendVotingWindow(
    input: ExtendVotingWindowInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{ cycle: AwardCycleDTO; notifiedCoordinatorsCount: number }> {
    const { existing, hasWinner, hodName } = await this.loadCycleContext(
      input.academicYear,
      adminUserId
    );
    if (!existing) {
      throw new Error("Open a voting window first before extending its closing date.");
    }
    if (hasWinner) {
      throw new Error("Cannot extend voting because the result has already been announced.");
    }

    const newEndAt = validateVotingWindowExtend(this.toCycleRecord(existing), input.votingEndAt);

    const updated = await prisma.awardCycle.update({
      where: { academicYear: input.academicYear },
      data: { votingEndAt: newEndAt, votingClosedAt: null, openedById: adminUserId },
      include: { openedBy: { select: { fullName: true } } },
    });

    await this.recordAudit(
      adminUserId,
      "AWARD_VOTING_WINDOW_EXTENDED",
      "AwardCycle",
      updated.cycleId,
      {
        academicYear: input.academicYear,
        previousEndAt: existing.votingEndAt?.toISOString() ?? null,
        votingEndAt: input.votingEndAt,
      }
    );

    const notifiedCoordinatorsCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "VOTING_EXTENDED",
      recipientScope: "COORDINATORS",
      windowStartAt: updated.votingStartAt,
      windowEndAt: updated.votingEndAt,
      hodName,
      customMessage: input.message,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(updated), input.academicYear, false),
      notifiedCoordinatorsCount,
    };
  }

  /**
   * Closes the voting window early so the HOD can review and announce the final result.
   */
  static async closeVotingWindow(
    input: CloseVotingWindowInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{ cycle: AwardCycleDTO; notifiedCoordinatorsCount: number }> {
    const { existing, hasWinner, hodName } = await this.loadCycleContext(
      input.academicYear,
      adminUserId
    );
    if (!existing) {
      throw new Error("Open a voting window first before closing it.");
    }

    const currentState = evaluateAwardCycleState(
      this.toCycleRecord(existing),
      input.academicYear,
      hasWinner
    );
    if (!currentState.canCloseVoting) {
      throw new Error("Voting window is already closed or completed.");
    }

    const updated = await prisma.awardCycle.update({
      where: { academicYear: input.academicYear },
      data: { votingClosedAt: new Date(), openedById: adminUserId },
      include: { openedBy: { select: { fullName: true } } },
    });

    await this.recordAudit(
      adminUserId,
      "AWARD_VOTING_WINDOW_CLOSED",
      "AwardCycle",
      updated.cycleId,
      {
        academicYear: input.academicYear,
      }
    );

    const notifiedCoordinatorsCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "VOTING_CLOSED",
      recipientScope: "COORDINATORS",
      windowStartAt: updated.votingStartAt,
      windowEndAt: updated.votingClosedAt ?? updated.votingEndAt,
      hodName,
      customMessage: input.message,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(updated), input.academicYear, false),
      notifiedCoordinatorsCount,
    };
  }

  /**
   * Announces the final winner once voting ends, crowns the leader, reveals counts & notifies all staff.
   */
  static async announceResult(
    input: AnnounceAwardResultInput,
    adminUserId: number,
    clientOrigin: string
  ): Promise<{
    cycle: AwardCycleDTO;
    winner: AwardNominationDTO;
    notifiedStaffCount: number;
    wasTie: boolean;
  }> {
    const { existing, hasWinner, hodName } = await this.loadCycleContext(
      input.academicYear,
      adminUserId
    );
    if (!existing) {
      throw new Error("Award cycle has not been configured yet.");
    }

    const currentState = evaluateAwardCycleState(
      this.toCycleRecord(existing),
      input.academicYear,
      hasWinner
    );
    if (currentState.phase === "COMPLETED") {
      throw new Error("The award winner has already been announced for this academic year.");
    }
    if (!currentState.canAnnounceResult) {
      throw new Error(
        currentState.phase === "VOTING_OPEN" || currentState.phase === "VOTING_SCHEDULED"
          ? "Close the voting window or wait until the voting end date passes before announcing the result."
          : "Voting window must complete before announcing the award winner."
      );
    }

    const shortlisted = await prisma.awardNomination.findMany({
      where: { academicYear: input.academicYear, status: AwardNominationStatus.SHORTLISTED },
      include: NOMINATION_INCLUDE,
    });

    const candidates =
      shortlisted.length > 0
        ? shortlisted
        : await prisma.awardNomination.findMany({
            where: { academicYear: input.academicYear },
            include: NOMINATION_INCLUDE,
          });

    let chosen: (typeof candidates)[number] & { voteCount: number };
    let wasTie: boolean;
    try {
      const outcome = resolveVotingWinner(
        candidates.map((c) => ({ ...c, voteCount: c.votes.length })),
        input.winnerNominationId
      );
      chosen = outcome.winner;
      wasTie = outcome.wasTie;
    } catch (err) {
      if (err instanceof AwardVoteTieError) {
        const tiedSet = new Set(err.tiedNominationIds);
        const tiedCandidates = candidates
          .filter((c) => tiedSet.has(c.nominationId))
          .map((c) => mapAwardNominationDTO(c, false));
        const tieErr = new Error(err.message) as Error & {
          statusCode?: number;
          tiedCandidates?: AwardNominationDTO[];
        };
        tieErr.statusCode = 409;
        tieErr.tiedCandidates = tiedCandidates;
        throw tieErr;
      }
      throw err;
    }

    const certificateUrl = `/certificates/MES-IMCC-AWARD-${chosen.academicYear.replace(
      "/",
      "-"
    )}-${chosen.nominationId}.pdf`;

    const [updatedWinner, updatedCycle] = await prisma.$transaction([
      prisma.awardNomination.update({
        where: { nominationId: chosen.nominationId },
        data: { status: AwardNominationStatus.WINNER, certificateUrl },
        include: NOMINATION_INCLUDE,
      }),
      prisma.awardCycle.update({
        where: { academicYear: input.academicYear },
        data: {
          status: AwardCycleStatus.COMPLETED,
          resultAnnouncedAt: new Date(),
          openedById: adminUserId,
        },
        include: { openedBy: { select: { fullName: true } } },
      }),
    ]);

    await this.recordAudit(
      adminUserId,
      "AWARD_RESULT_ANNOUNCED",
      "AwardNomination",
      chosen.nominationId,
      {
        alumniId: chosen.alumniId,
        academicYear: input.academicYear,
        voteCount: chosen.voteCount,
        wasTie,
        certificateUrl,
      }
    );

    const winnerDto = mapAwardNominationDTO(updatedWinner, true);

    const notifiedStaffCount = await this.notifyStaffRecipients({
      academicYear: input.academicYear,
      eventType: "WINNER_ANNOUNCED",
      recipientScope: "ALL_STAFF",
      windowStartAt: updatedCycle.votingStartAt,
      windowEndAt: updatedCycle.votingClosedAt ?? updatedCycle.votingEndAt,
      hodName,
      customMessage: input.message,
      winnerName: winnerDto.alumniName,
      winnerCellName: winnerDto.cellName,
      clientOrigin,
    });

    return {
      cycle: evaluateAwardCycleState(this.toCycleRecord(updatedCycle), input.academicYear, true),
      winner: winnerDto,
      notifiedStaffCount,
      wasTie,
    };
  }
}
