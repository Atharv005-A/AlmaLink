import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  loginSchema,
  alumniRegisterSchema,
  alumniResubmitSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  staffOnboardingSchema,
} from "@almalink/shared";

const router = Router();

// Public Routes
router.post("/register", validateBody(alumniRegisterSchema), AuthController.register);
router.get("/registration-status", AuthController.getRegistrationStatus);
router.post("/login", validateBody(loginSchema), AuthController.login);
router.post("/forgot-password", validateBody(forgotPasswordSchema), AuthController.forgotPassword);
router.post("/reset-password", validateBody(resetPasswordSchema), AuthController.resetPassword);
router.post(
  "/onboarding/complete",
  validateBody(staffOnboardingSchema),
  AuthController.completeStaffOnboarding
);
router.get("/invitation/:token", AuthController.verifyInvitation);

// Protected Routes (Session Required)
router.get("/me", requireAuth, AuthController.getCurrentUser);
router.patch(
  "/registration-resubmit",
  requireAuth,
  validateBody(alumniResubmitSchema),
  AuthController.resubmitRegistration
);
router.post("/logout", requireAuth, AuthController.logout);

export default router;
