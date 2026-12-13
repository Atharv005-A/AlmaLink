/**
 * awards.controller.ts
 * -------------------------------------------------
 * HTTP controllers for Module 7:
 * Private Leaderboard, Seasonal Award Nominations & Staff Voting
 * -------------------------------------------------
 */

import { Request, Response } from "express";
import { getCurrentAcademicYear } from "@almalink/shared";
import { AwardsService } from "../services/awards.service.js";
import { AwardCycleService } from "../services/award-cycle.service.js";

// GET /api/leaderboard
export async function getLeaderboard(req: Request, res: Response): Promise<void> {
  try {
    const academicYear = (req.query.academicYear as string) || getCurrentAcademicYear();
    const cellId = req.query.cellId ? parseInt(req.query.cellId as string, 10) : undefined;
    const batch = req.query.batch ? parseInt(req.query.batch as string, 10) : undefined;

    const data = await AwardsService.getLeaderboard({ academicYear, cellId, batch });

    res.status(200).json({
      status: "success",
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve leaderboard data",
    });
  }
}

// GET /api/awards/nominations
export async function getNominations(req: Request, res: Response): Promise<void> {
  try {
    const academicYear = (req.query.academicYear as string) || getCurrentAcademicYear();
    const cellId = req.query.cellId ? parseInt(req.query.cellId as string, 10) : undefined;

    const data = await AwardsService.getNominations({ academicYear, cellId });

    res.status(200).json({
      status: "success",
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve nominations",
    });
  }
}

// GET /api/awards/cycle
export async function getAwardCycle(req: Request, res: Response): Promise<void> {
  try {
    const academicYear = (req.query.academicYear as string) || getCurrentAcademicYear();
    const data = await AwardCycleService.getCycle(academicYear);

    res.status(200).json({
      status: "success",
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve award cycle status",
    });
  }
}

function getClientOrigin(req: Request): string {
  return req.headers.origin || process.env.CLIENT_URL || "http://localhost:5173";
}

async function runAdminCycleAction(
  req: Request,
  res: Response,
  fallbackError: string,
  runner: (
    adminUserId: number,
    clientOrigin: string
  ) => Promise<{
    message: string;
    data: unknown;
    notifiedCount?: number;
    winner?: unknown;
    wasTie?: boolean;
  }>
): Promise<void> {
  try {
    const adminUserId = req.user?.userId;
    if (!adminUserId) {
      res.status(401).json({ status: "error", message: "Authentication required." });
      return;
    }

    const result = await runner(adminUserId, getClientOrigin(req));
    res.status(200).json({
      status: "success",
      message: result.message,
      data: result.data,
      ...(result.notifiedCount !== undefined
        ? { notifiedCoordinatorsCount: result.notifiedCount }
        : {}),
      ...(result.winner !== undefined ? { winner: result.winner } : {}),
      ...(result.wasTie !== undefined ? { wasTie: result.wasTie } : {}),
    });
  } catch (error: any) {
    const statusCode = typeof error.statusCode === "number" ? error.statusCode : 400;
    res.status(statusCode).json({
      status: statusCode === 409 ? "tie" : "error",
      message: error.message || fallbackError,
      ...(Array.isArray(error.tiedCandidates) ? { tiedCandidates: error.tiedCandidates } : {}),
    });
  }
}

// POST /api/awards/cycle/open
export async function openNominationWindow(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to open nomination window",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.openNominationWindow(
        req.body,
        adminUserId,
        clientOrigin
      );
      return {
        message: `Nomination window opened and email sent to ${result.notifiedCoordinatorsCount} cell coordinator(s).`,
        data: result.cycle,
        notifiedCount: result.notifiedCoordinatorsCount,
      };
    }
  );
}

// PATCH /api/awards/cycle/extend
export async function extendNominationWindow(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to extend nomination window",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.extendNominationWindow(
        req.body,
        adminUserId,
        clientOrigin
      );
      return {
        message: `Nomination deadline extended and email sent to ${result.notifiedCoordinatorsCount} cell coordinator(s).`,
        data: result.cycle,
        notifiedCount: result.notifiedCoordinatorsCount,
      };
    }
  );
}

// POST /api/awards/cycle/close-nomination
export async function closeNominationWindow(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to close nomination window",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.closeNominationWindow(
        req.body,
        adminUserId,
        clientOrigin
      );
      return {
        message: `Nomination window closed and email sent to ${result.notifiedCoordinatorsCount} cell coordinator(s). Voting window is now unlocked.`,
        data: result.cycle,
        notifiedCount: result.notifiedCoordinatorsCount,
      };
    }
  );
}

// POST /api/awards/cycle/open-voting
export async function openVotingWindow(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to open voting window",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.openVotingWindow(req.body, adminUserId, clientOrigin);
      return {
        message: `Voting window opened and email sent to ${result.notifiedCoordinatorsCount} cell coordinator(s). Nominations are now locked.`,
        data: result.cycle,
        notifiedCount: result.notifiedCoordinatorsCount,
      };
    }
  );
}

// PATCH /api/awards/cycle/extend-voting
export async function extendVotingWindow(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to extend voting window",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.extendVotingWindow(
        req.body,
        adminUserId,
        clientOrigin
      );
      return {
        message: `Voting deadline extended and email sent to ${result.notifiedCoordinatorsCount} cell coordinator(s).`,
        data: result.cycle,
        notifiedCount: result.notifiedCoordinatorsCount,
      };
    }
  );
}

// POST /api/awards/cycle/close-voting
export async function closeVotingWindow(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to close voting window",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.closeVotingWindow(req.body, adminUserId, clientOrigin);
      return {
        message: `Voting window closed. You can now announce the result or extend voting if needed.`,
        data: result.cycle,
        notifiedCount: result.notifiedCoordinatorsCount,
      };
    }
  );
}

// POST /api/awards/cycle/announce-result
export async function announceResult(req: Request, res: Response): Promise<void> {
  await runAdminCycleAction(
    req,
    res,
    "Failed to announce award winner",
    async (adminUserId, clientOrigin) => {
      const result = await AwardCycleService.announceResult(req.body, adminUserId, clientOrigin);
      return {
        message: `${result.winner.alumniName || "Winner"} announced on the Leaderboard! Notified ${result.notifiedStaffCount} staff member(s).`,
        data: result.cycle,
        winner: result.winner,
        wasTie: result.wasTie,
        notifiedCount: result.notifiedStaffCount,
      };
    }
  );
}

// POST /api/awards/nominations
export async function createNomination(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ status: "error", message: "Authentication required." });
      return;
    }

    const data = await AwardsService.createNomination(req.body, {
      userId: req.user.userId,
      role: req.user.role,
      cellId: req.user.cellId,
    });

    res.status(201).json({
      status: "success",
      message: "Nomination submitted successfully.",
      data,
    });
  } catch (error: any) {
    const message = error.message || "Failed to submit nomination";
    const statusCode =
      message.includes("Only Cell Coordinators") || message.includes("own assigned cell")
        ? 403
        : 400;
    res.status(statusCode).json({
      status: "error",
      message,
    });
  }
}

// GET /api/awards/shortlist
export async function getShortlist(req: Request, res: Response): Promise<void> {
  try {
    const academicYear = (req.query.academicYear as string) || getCurrentAcademicYear();
    const data = await AwardsService.getShortlist(academicYear);

    res.status(200).json({
      status: "success",
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve shortlist",
    });
  }
}

// POST /api/awards/shortlist
export async function updateShortlist(req: Request, res: Response): Promise<void> {
  try {
    const { academicYear, nominationIds } = req.body;
    if (!academicYear || !Array.isArray(nominationIds)) {
      res.status(400).json({
        status: "error",
        message: "academicYear and nominationIds array are required",
      });
      return;
    }

    const data = await AwardsService.updateShortlist(academicYear, nominationIds);

    res.status(200).json({
      status: "success",
      message: "Shortlist updated successfully.",
      data,
    });
  } catch (error: any) {
    res.status(400).json({
      status: "error",
      message: error.message || "Failed to update shortlist",
    });
  }
}

// POST /api/awards/vote
export async function castVote(req: Request, res: Response): Promise<void> {
  try {
    const voterId = req.user?.userId ?? 1;
    const result = await AwardsService.castVote(req.body, voterId);

    res.status(200).json({
      status: "success",
      message: result.message,
      data: { voteId: result.voteId },
    });
  } catch (error: any) {
    res.status(400).json({
      status: "error",
      message: error.message || "Failed to cast vote",
    });
  }
}

// GET /api/awards/voting-status
export async function getVotingStatus(req: Request, res: Response): Promise<void> {
  try {
    const academicYear = (req.query.academicYear as string) || getCurrentAcademicYear();
    const voterId = req.user?.userId ?? 1;

    const data = await AwardsService.getVotingStatus(academicYear, voterId);

    res.status(200).json({
      status: "success",
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to check voting status",
    });
  }
}

// POST /api/awards/winner
export async function confirmWinner(req: Request, res: Response): Promise<void> {
  try {
    const adminUserId = req.user?.userId ?? 1;
    const nominationId = parseInt(req.body.nominationId, 10);

    if (isNaN(nominationId)) {
      res.status(400).json({
        status: "error",
        message: "Valid nominationId is required",
      });
      return;
    }

    const data = await AwardsService.confirmWinner(nominationId, adminUserId, getClientOrigin(req));

    res.status(200).json({
      status: "success",
      message: "Annual Alumni of the Year winner confirmed and certificate generated.",
      data,
    });
  } catch (error: any) {
    res.status(400).json({
      status: "error",
      message: error.message || "Failed to confirm award winner",
    });
  }
}

// GET /api/awards/winner
export async function getWinner(req: Request, res: Response): Promise<void> {
  try {
    const academicYear = (req.query.academicYear as string) || getCurrentAcademicYear();
    const data = await AwardsService.getWinner(academicYear);

    res.status(200).json({
      status: "success",
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve award winner",
    });
  }
}
