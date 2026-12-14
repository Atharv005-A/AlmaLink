/**
 * invitations.controller.ts
 * -------------------------------------------------
 * HTTP controllers for Module 4: Matchmaking and Invitations.
 *
 * Endpoints handled:
 *  - GET   /api/invitations/match/:activityId   -> get ranked alumni recommendations
 *  - POST  /api/invitations/dispatch            -> dispatch invitations in bulk
 *  - GET   /api/invitations/activity/:id        -> get activity invitation tracking roster
 *  - GET   /api/invitations/my                  -> get invitations for logged in alumnus
 *  - PATCH /api/invitations/:id/rsvp            -> accept or decline invitation
 * -------------------------------------------------
 */

import { Request, Response } from "express";
import { Role } from "@almalink/shared";
import { prisma } from "../config/prisma.js";
import * as MatchmakingService from "../services/matchmaking.service.js";
import { assertCoordinatorCellOwnership, ForbiddenError } from "../utils/authorization.js";

async function ensureActivityAccess(req: Request, activityId: number): Promise<void> {
  const activity = await prisma.activity.findUnique({
    where: { activityId },
    select: { cellId: true },
  });
  if (!activity) {
    throw new Error("Activity not found.");
  }
  assertCoordinatorCellOwnership(req.user, activity.cellId);
}

// GET /api/invitations/match/:activityId
export async function getRecommendations(req: Request, res: Response): Promise<void> {
  try {
    const activityId = parseInt(req.params.activityId, 10);
    if (isNaN(activityId)) {
      res.status(400).json({ status: "fail", message: "Invalid activity ID" });
      return;
    }

    await ensureActivityAccess(req, activityId);

    const matches = await MatchmakingService.getMatchRecommendations(activityId);
    res.status(200).json({
      status: "success",
      count: matches.length,
      data: matches,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    if (error.message === "Activity not found.") {
      res.status(404).json({ status: "fail", message: error.message });
      return;
    }
    res
      .status(500)
      .json({ status: "error", message: error.message || "Failed to calculate matches" });
  }
}

// POST /api/invitations/dispatch
export async function dispatch(req: Request, res: Response): Promise<void> {
  try {
    const activityId = Number(req.body.activityId);
    await ensureActivityAccess(req, activityId);

    const senderUserId = req.user!.userId;
    const clientOrigin = req.headers.origin || process.env.CLIENT_URL || "http://localhost:5173";
    const result = await MatchmakingService.bulkDispatchInvitations(
      req.body,
      senderUserId,
      clientOrigin
    );

    res.status(201).json({
      status: "success",
      message: `Successfully dispatched ${result.length} invitations.`,
      data: result,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    if (error.message === "Activity not found.") {
      res.status(404).json({ status: "fail", message: error.message });
      return;
    }
    if (error.message?.includes("already been invited")) {
      res.status(400).json({ status: "fail", message: error.message });
      return;
    }
    res
      .status(500)
      .json({ status: "error", message: error.message || "Failed to dispatch invitations" });
  }
}

// GET /api/invitations/activity/:activityId
export async function getByActivity(req: Request, res: Response): Promise<void> {
  try {
    const activityId = parseInt(req.params.activityId, 10);
    if (isNaN(activityId)) {
      res.status(400).json({ status: "fail", message: "Invalid activity ID" });
      return;
    }

    await ensureActivityAccess(req, activityId);

    const roster = await MatchmakingService.getActivityInvitations(activityId);
    res.status(200).json({
      status: "success",
      count: roster.length,
      data: roster,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    if (error.message === "Activity not found.") {
      res.status(404).json({ status: "fail", message: error.message });
      return;
    }
    res
      .status(500)
      .json({ status: "error", message: error.message || "Failed to fetch invitation roster" });
  }
}

// GET /api/invitations/my
export async function getMyInvitations(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const invitations = await MatchmakingService.getAlumniInvitations(userId);

    res.status(200).json({
      status: "success",
      count: invitations.length,
      data: invitations,
    });
  } catch (error: any) {
    res
      .status(500)
      .json({ status: "error", message: error.message || "Failed to fetch your invitations" });
  }
}

// PATCH /api/invitations/:id/rsvp
export async function submitRsvp(req: Request, res: Response): Promise<void> {
  try {
    const invitationId = parseInt(req.params.id, 10);
    if (isNaN(invitationId)) {
      res.status(400).json({ status: "fail", message: "Invalid invitation ID" });
      return;
    }

    let requestingAlumniId: number | null | undefined = undefined;
    if (req.user?.role === Role.ALUMNI) {
      const profile = await prisma.alumniProfile.findUnique({
        where: { userId: req.user.userId },
        select: { alumniId: true },
      });
      requestingAlumniId = profile?.alumniId ?? null;
    }

    const updated = await MatchmakingService.rsvpInvitation(
      invitationId,
      req.body,
      requestingAlumniId
    );
    res.status(200).json({
      status: "success",
      message: `Invitation marked as ${updated.status}.`,
      data: updated,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    res.status(400).json({ status: "fail", message: error.message || "Failed to submit RSVP" });
  }
}

// POST /api/invitations/:id/remind
export async function sendReminder(req: Request, res: Response): Promise<void> {
  try {
    const invitationId = parseInt(req.params.id, 10);
    if (isNaN(invitationId)) {
      res.status(400).json({ status: "fail", message: "Invalid invitation ID" });
      return;
    }

    const invitation = await prisma.invitation.findUnique({
      where: { invitationId },
      include: { activity: { select: { cellId: true } } },
    });
    if (!invitation) {
      res.status(404).json({ status: "fail", message: "Invitation not found." });
      return;
    }

    assertCoordinatorCellOwnership(req.user, invitation.activity.cellId);

    const clientOrigin = req.headers.origin || process.env.CLIENT_URL || "http://localhost:5173";
    const result = await MatchmakingService.sendInvitationReminder(invitationId, clientOrigin);

    res.status(200).json({
      status: "success",
      message: `Reminder dispatched to ${result.alumniName}.`,
      data: result,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    res.status(400).json({ status: "fail", message: error.message || "Failed to send reminder" });
  }
}
