/**
 * participations.controller.ts
 * -------------------------------------------------
 * HTTP controllers for Module 6: Attendance Recording & Scoring Engine.
 *
 * Endpoints:
 *  - POST  /api/participations                  -> record attendance and award points
 *  - GET   /api/participations/activity/:id     -> get activity participation records
 *  - GET   /api/participations/alumni/:alumniId -> get alumni points history
 *  - GET   /api/scoring-rubric                  -> get scoring policies
 *  - PUT   /api/scoring-rubric                  -> update a scoring policy
 * -------------------------------------------------
 */

import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import * as ParticipationService from "../services/participations.service.js";
import { assertCoordinatorCellOwnership, ForbiddenError } from "../utils/authorization.js";

// POST /api/participations
export async function recordAttendance(req: Request, res: Response): Promise<void> {
  try {
    const activityId = Number(req.body.activityId);
    const activity = await prisma.activity.findUnique({
      where: { activityId },
      select: { cellId: true },
    });
    if (!activity) {
      res.status(404).json({ status: "fail", message: "Activity not found." });
      return;
    }
    assertCoordinatorCellOwnership(req.user, activity.cellId);

    const verifiedById = req.user?.userId ?? 1;
    const record = await ParticipationService.recordAttendance(req.body, verifiedById);

    res.status(201).json({
      status: "success",
      message: record.requiresApproval
        ? "Attendance saved and queued for College Admin dual sign-off."
        : "Attendance and contribution points successfully recorded.",
      data: record,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to record participation",
    });
  }
}

// GET /api/participations/activity/:activityId
export async function getByActivity(req: Request, res: Response): Promise<void> {
  try {
    const activityId = parseInt(req.params.activityId, 10);
    if (isNaN(activityId)) {
      res.status(400).json({ status: "fail", message: "Invalid activity ID" });
      return;
    }

    const activity = await prisma.activity.findUnique({
      where: { activityId },
      select: { cellId: true },
    });
    if (!activity) {
      res.status(404).json({ status: "fail", message: "Activity not found." });
      return;
    }
    assertCoordinatorCellOwnership(req.user, activity.cellId);

    const records = await ParticipationService.getActivityParticipations(activityId);
    res.status(200).json({
      status: "success",
      count: records.length,
      data: records,
    });
  } catch (error: any) {
    if (error instanceof ForbiddenError) {
      res.status(403).json({ status: "fail", message: error.message });
      return;
    }
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve participation records",
    });
  }
}

// GET /api/participations/alumni/:alumniId
export async function getByAlumni(req: Request, res: Response): Promise<void> {
  try {
    const alumniId = parseInt(req.params.alumniId, 10);
    if (isNaN(alumniId)) {
      res.status(400).json({ status: "fail", message: "Invalid alumni ID" });
      return;
    }

    const history = await ParticipationService.getAlumniPointsHistory(alumniId);
    res.status(200).json({
      status: "success",
      data: history,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve alumni points history",
    });
  }
}

// GET /api/scoring-rubric
export async function getScoringRubric(req: Request, res: Response): Promise<void> {
  try {
    const policies = await ParticipationService.getScoringPolicies();
    res.status(200).json({
      status: "success",
      count: policies.length,
      data: policies,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to retrieve scoring rubric",
    });
  }
}

// PUT /api/scoring-rubric
export async function updateScoringPolicy(req: Request, res: Response): Promise<void> {
  try {
    const { activityType, defaultPoints, description } = req.body;
    const updatedById = req.user?.userId ?? 1;

    const policy = await ParticipationService.updateScoringPolicy(
      activityType,
      defaultPoints,
      description,
      updatedById
    );

    res.status(200).json({
      status: "success",
      message: `Scoring policy for '${activityType}' successfully updated.`,
      data: policy,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to update scoring policy",
    });
  }
}

// GET /api/scoring-rubric/rubric/threshold
export async function getDualSignOffThreshold(req: Request, res: Response): Promise<void> {
  try {
    const config = await ParticipationService.getDualSignOffThreshold();
    res.status(200).json({ status: "success", data: config });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to load dual sign-off threshold",
    });
  }
}

// PUT /api/scoring-rubric/rubric/threshold
export async function updateDualSignOffThreshold(req: Request, res: Response): Promise<void> {
  try {
    const updatedById = req.user?.userId ?? 1;
    const clientIp =
      (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
    const config = await ParticipationService.updateDualSignOffThreshold(
      req.body.thresholdPoints,
      updatedById,
      clientIp
    );
    res.status(200).json({
      status: "success",
      message: `Dual sign-off threshold set to ${config.thresholdPoints} pts.`,
      data: config,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to update dual sign-off threshold",
    });
  }
}

// POST /api/scoring-rubric/rubric/reset
export async function resetScoringRubric(req: Request, res: Response): Promise<void> {
  try {
    const adminUserId = req.user?.userId ?? 1;
    const policies = await ParticipationService.resetScoringPolicies(adminUserId);
    res.status(200).json({
      status: "success",
      message: "Scoring rubric reset to institutional defaults.",
      data: policies,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to reset scoring rubric",
    });
  }
}

// GET /api/participations/pending
export async function getPendingApprovals(_req: Request, res: Response): Promise<void> {
  try {
    const pending = await ParticipationService.getPendingApprovals();
    res.status(200).json({
      status: "success",
      count: pending.length,
      data: pending,
    });
  } catch (error: any) {
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to load pending participation approvals",
    });
  }
}

// PATCH /api/participations/:id/review
export async function reviewPendingParticipation(req: Request, res: Response): Promise<void> {
  try {
    const participationId = parseInt(req.params.id, 10);
    if (isNaN(participationId)) {
      res.status(400).json({ status: "fail", message: "Invalid participation ID" });
      return;
    }

    const adminUserId = req.user?.userId ?? 1;
    const clientIp =
      (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
    const updated = await ParticipationService.reviewPendingParticipation(
      participationId,
      adminUserId,
      req.body.decision,
      req.body.reason,
      clientIp
    );

    res.status(200).json({
      status: "success",
      message:
        req.body.decision === "APPROVE"
          ? "High-point participation approved and points credited."
          : "Participation points submission rejected.",
      data: updated,
    });
  } catch (error: any) {
    res.status(400).json({
      status: "fail",
      message: error.message || "Failed to review pending participation",
    });
  }
}
