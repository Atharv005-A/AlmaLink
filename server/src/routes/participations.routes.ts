/**
 * participations.routes.ts
 * -------------------------------------------------
 * REST route definitions for Module 6: Attendance Recording & Scoring Engine.
 * -------------------------------------------------
 */

import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  recordParticipationSchema,
  reviewParticipationSchema,
  updateDualSignOffThresholdSchema,
  updateScoringPolicySchema,
  Role,
} from "@almalink/shared";
import * as ParticipationsController from "../controllers/participations.controller.js";

const router = Router();

// All participation routes require a valid login session
router.use(requireAuth);

// Record alumni attendance & award contribution points (Cell Coordinator ONLY)
router.post(
  "/",
  requireRole(Role.CELL_COORDINATOR),
  validateBody(recordParticipationSchema),
  ParticipationsController.recordAttendance
);

// Get activity participation roster (Cell Coordinator ONLY)
router.get(
  "/activity/:activityId",
  requireRole(Role.CELL_COORDINATOR),
  ParticipationsController.getByActivity
);

// Get alumni verified points history
router.get(
  "/alumni/:alumniId",
  requireRole(Role.CELL_COORDINATOR, Role.COLLEGE_ADMIN, Role.SUPER_ADMIN, Role.ALUMNI),
  ParticipationsController.getByAlumni
);

// Get scoring rubric policies (Admin & Coordinators)
router.get(
  "/rubric",
  requireRole(Role.CELL_COORDINATOR, Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  ParticipationsController.getScoringRubric
);

// Get high-point participations awaiting College Admin dual sign-off
router.get(
  "/pending",
  requireRole(Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  ParticipationsController.getPendingApprovals
);

// Approve or reject a pending dual sign-off participation
router.patch(
  "/:id/review",
  requireRole(Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  validateBody(reviewParticipationSchema),
  ParticipationsController.reviewPendingParticipation
);

// Update scoring rubric policy (College Admin only)
router.put(
  "/rubric",
  requireRole(Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  validateBody(updateScoringPolicySchema),
  ParticipationsController.updateScoringPolicy
);

// Get & update dual sign-off threshold
router.get(
  "/rubric/threshold",
  requireRole(Role.CELL_COORDINATOR, Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  ParticipationsController.getDualSignOffThreshold
);

router.put(
  "/rubric/threshold",
  requireRole(Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  validateBody(updateDualSignOffThresholdSchema),
  ParticipationsController.updateDualSignOffThreshold
);

// Reset scoring rubric policies to institutional defaults
router.post(
  "/rubric/reset",
  requireRole(Role.COLLEGE_ADMIN, Role.SUPER_ADMIN),
  ParticipationsController.resetScoringRubric
);

export default router;
