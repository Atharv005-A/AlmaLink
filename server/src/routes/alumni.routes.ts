import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  Role,
  adminAdjustPointsSchema,
  adminAlumniStatusSchema,
  adminAlumniUpdateSchema,
} from "@almalink/shared";
import { AlumniController } from "../controllers/alumni.controller.js";

const router = Router();

// All alumni endpoints require an active session
router.use(requireAuth);

router.get("/profile", AlumniController.getProfile);
router.patch("/profile", AlumniController.updateProfile);
router.get("/dashboard", AlumniController.getDashboard);
router.get("/", AlumniController.listAlumni);
router.get("/:id", AlumniController.getAlumniById);

// Admin-only management actions on individual alumni records
router.patch(
  "/:id",
  requireRole(Role.SUPER_ADMIN, Role.COLLEGE_ADMIN),
  validateBody(adminAlumniUpdateSchema),
  AlumniController.updateAlumniByAdmin
);
router.patch(
  "/:id/status",
  requireRole(Role.SUPER_ADMIN, Role.COLLEGE_ADMIN),
  validateBody(adminAlumniStatusSchema),
  AlumniController.updateAlumniStatus
);
router.patch(
  "/:id/points",
  requireRole(Role.SUPER_ADMIN, Role.COLLEGE_ADMIN),
  validateBody(adminAdjustPointsSchema),
  AlumniController.adjustAlumniPoints
);

export default router;
