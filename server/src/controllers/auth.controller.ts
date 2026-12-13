import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { AuthService, AUTH_COOKIE_NAME } from "../services/auth.service.js";
import { EmailService } from "../services/email.service.js";
import { NotificationService } from "../services/notification.service.js";
import { validateResubmissionEligibility } from "../utils/alumni-resubmission.js";
import {
  LoginInput,
  AlumniRegisterInput,
  AlumniResubmitInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  StaffOnboardingInput,
  UserSession,
  Role,
  UserStatus,
  AuditAction,
} from "@almalink/shared";

export class AuthController {
  /**
   * POST /api/auth/register
   * Registers a new alumnus with status PENDING and alumniProfile verificationStatus PENDING
   */
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const {
        fullName,
        email,
        phone,
        password,
        program,
        graduationYear,
        enrollmentNo,
      }: AlumniRegisterInput = req.body;

      // 1. Check if email already exists
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        res.status(409).json({
          status: "fail",
          message:
            "An account with this email address already exists. Please sign in or use another email.",
        });
        return;
      }

      // 2. Check if enrollment number is already registered
      const existingAlumni = await prisma.alumniProfile.findUnique({
        where: { enrollmentNo },
      });

      if (existingAlumni) {
        res.status(409).json({
          status: "fail",
          message:
            "An alumni registration with this enrollment number already exists. If this is an error, please contact college administration.",
        });
        return;
      }

      // 3. Find ALUMNI role
      const alumniRole = await prisma.role.findUnique({
        where: { name: Role.ALUMNI },
      });

      if (!alumniRole) {
        res.status(500).json({
          status: "error",
          message: "Alumni role not configured in the system.",
        });
        return;
      }

      // 4. Hash password
      const passwordHash = await AuthService.hashPassword(password);

      // 5. Create user and profile in transaction
      const clientIp =
        (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";

      const { user, profile } = await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            roleId: alumniRole.roleId,
            email,
            passwordHash,
            fullName,
            phone,
            status: "PENDING",
          },
        });

        const newProfile = await tx.alumniProfile.create({
          data: {
            userId: newUser.userId,
            program,
            graduationYear,
            enrollmentNo,
            consentGiven: true,
            verificationStatus: "PENDING",
            profileCompleted: false,
            willingToParticipate: true,
          },
        });

        await tx.auditLog.create({
          data: {
            userId: newUser.userId,
            action: AuditAction.ALUMNI_REGISTERED,
            entityType: "AlumniProfile",
            entityId: newProfile.alumniId,
            details: JSON.stringify({
              program,
              graduationYear,
              enrollmentNo,
              registeredAt: new Date().toISOString(),
            }),
            ipAddress: clientIp.slice(0, 45),
          },
        });

        await NotificationService.notifyAdmins(
          {
            title: "New Alumni Verification Request",
            message: `${fullName} (${program} '${String(graduationYear).slice(-2)}) registered with enrollment ${enrollmentNo}.`,
            type: "INFO",
            link: `/admin/verifications/${newProfile.alumniId}`,
          },
          tx
        );

        return { user: newUser, profile: newProfile };
      });

      const referenceId = `AL-${String(profile.alumniId).padStart(4, "0")}`;

      // Issue browser-session cookie so the alumnus can resubmit if changes are requested right away
      const sessionToken = AuthService.generateToken(
        {
          userId: user.userId,
          email: user.email,
          role: Role.ALUMNI,
          cellId: null,
        },
        "1d"
      );
      AuthService.setAuthCookie(res, sessionToken, null);

      // 6. Send acknowledgment email asynchronously
      EmailService.sendAlumniRegistrationReceivedEmail(
        user.email,
        user.fullName,
        referenceId
      ).catch((err) => {
        console.error("[EMAIL ERROR] Failed to send registration email:", err);
      });

      res.status(201).json({
        status: "success",
        message: "Registration submitted successfully. College verification is in progress.",
        data: {
          referenceId,
          fullName: user.fullName,
          email: user.email,
          program: profile.program,
          graduationYear: profile.graduationYear,
          submittedAt: profile.createdAt.toISOString(),
        },
      });
    } catch (err: any) {
      console.error("[AUTH REGISTER ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to process alumni registration. Please try again.",
      });
    }
  }

  /**
   * POST /api/auth/login
   * Authenticates user, verifies password, and sets HTTP-only session cookie
   */
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, rememberMe }: LoginInput = req.body;
      const clientIp =
        (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";

      // 1. Fetch user by email including role and coordinator info
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          role: true,
          cellCoordinator: {
            include: { cell: { select: { name: true } } },
          },
          alumniProfile: {
            select: {
              verificationStatus: true,
              alumniId: true,
              program: true,
              graduationYear: true,
            },
          },
        },
      });

      if (!user) {
        res.status(401).json({
          status: "fail",
          message: "Invalid email or password.",
        });
        return;
      }

      // 2. Check account status before verifying credentials
      if (user.status === "ARCHIVED") {
        res.status(403).json({
          status: "fail",
          message: "This account has been archived. Please contact IMCC college administration.",
        });
        return;
      }

      if (user.status === "INACTIVE") {
        res.status(403).json({
          status: "fail",
          message: "This account has been deactivated. Please contact IMCC college administration.",
        });
        return;
      }

      if (user.status === "INVITED") {
        res.status(403).json({
          status: "fail",
          message:
            "Your staff account is pending activation. Please complete setup using your invitation email.",
        });
        return;
      }

      // 3. Verify password hash
      const isPasswordValid = await AuthService.comparePassword(password, user.passwordHash);
      if (!isPasswordValid) {
        await prisma.auditLog
          .create({
            data: {
              userId: user.userId,
              action: AuditAction.LOGIN_FAILURE,
              entityType: "User",
              entityId: user.userId,
              details: JSON.stringify({ email: user.email, reason: "Invalid password" }),
              ipAddress: clientIp.slice(0, 45),
            },
          })
          .catch(() => {});

        res.status(401).json({
          status: "fail",
          message: "Invalid email or password.",
        });
        return;
      }

      // 4. Extract role and assigned cell if coordinator
      const userRole = user.role.name as Role;
      const cellId = user.cellCoordinator?.cellId || null;

      // 5. Generate signed JWT token (persistent 30d cookie vs browser-session cookie)
      const tokenExpiry = rememberMe ? "30d" : "1d";
      const cookieMaxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : null;

      const token = AuthService.generateToken(
        {
          userId: user.userId,
          email: user.email,
          role: userRole,
          cellId,
        },
        tokenExpiry
      );

      // 6. Set HTTP-only cookie
      AuthService.setAuthCookie(res, token, cookieMaxAgeMs);

      await prisma.auditLog
        .create({
          data: {
            userId: user.userId,
            action: AuditAction.LOGIN_SUCCESS,
            entityType: "User",
            entityId: user.userId,
            details: JSON.stringify({ role: userRole, rememberMe: Boolean(rememberMe) }),
            ipAddress: clientIp.slice(0, 45),
          },
        })
        .catch(() => {});

      // 7. Format clean session DTO
      const session: UserSession = {
        userId: user.userId,
        email: user.email,
        fullName: user.fullName,
        role: userRole,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        cellId,
        cellName: user.cellCoordinator?.cell?.name || null,
        alumniId: user.alumniProfile?.alumniId || null,
        program: user.alumniProfile?.program || null,
        graduationYear: user.alumniProfile?.graduationYear || null,
        status: user.status as UserStatus,
      };

      res.status(200).json({
        status: "success",
        message: "Authentication successful.",
        data: {
          user: session,
          token, // Included for non-browser / mobile / API clients
          alumniVerificationStatus: user.alumniProfile?.verificationStatus || null,
        },
      });
    } catch (err: any) {
      console.error("[AUTH LOGIN ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Authentication service error. Please try again.",
      });
    }
  }

  /**
   * GET /api/auth/me
   * Restores authenticated user profile from active session token
   */
  static async getCurrentUser(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ status: "fail", message: "Not authenticated" });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { userId: req.user.userId },
        include: {
          role: true,
          cellCoordinator: {
            include: { cell: true },
          },
          alumniProfile: {
            select: {
              alumniId: true,
              enrollmentNo: true,
              program: true,
              graduationYear: true,
              verificationStatus: true,
              profileCompleted: true,
            },
          },
        },
      });

      if (!user) {
        res.status(404).json({ status: "fail", message: "User account not found." });
        return;
      }

      const session: UserSession = {
        userId: user.userId,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name as Role,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        cellId: user.cellCoordinator?.cellId || null,
        cellName: user.cellCoordinator?.cell?.name || null,
        alumniId: user.alumniProfile?.alumniId || null,
        program: user.alumniProfile?.program || null,
        graduationYear: user.alumniProfile?.graduationYear || null,
        status: user.status as UserStatus,
      };

      res.status(200).json({
        status: "success",
        data: {
          user: session,
          coordinatorCell: user.cellCoordinator?.cell || null,
          alumniProfile: user.alumniProfile || null,
        },
      });
    } catch (err: any) {
      console.error("[AUTH GET CURRENT USER ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to retrieve session.",
      });
    }
  }

  /**
   * POST /api/auth/logout
   * Clears the HTTP-only session cookie
   */
  static async logout(_req: Request, res: Response): Promise<void> {
    AuthService.clearAuthCookie(res);
    res.status(200).json({
      status: "success",
      message: "Successfully signed out.",
    });
  }

  /**
   * POST /api/auth/forgot-password
   * Dispatches a secure password recovery token
   */
  static async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const { email }: ForgotPasswordInput = req.body;

      const user = await prisma.user.findUnique({
        where: { email },
      });

      // We respond with a generic success message even if email is not found to prevent user enumeration
      if (!user) {
        res.status(200).json({
          status: "success",
          message: "If that email is registered, password recovery instructions have been sent.",
        });
        return;
      }

      const resetToken = AuthService.generateTemporaryToken(
        { userId: user.userId, email: user.email, purpose: "password_reset" },
        "1h"
      );

      // Construct reset link dynamically adapting to client origin
      const clientOrigin = req.headers.origin || process.env.CLIENT_URL || "http://localhost:5173";
      const resetLink = `${clientOrigin}/reset-password?token=${resetToken}`;
      console.log(`[DEV] Password reset link for ${email}: ${resetLink}`);

      // Dispatch password reset email via Brevo service (or console simulation in dev)
      await EmailService.sendPasswordResetEmail(user.email, user.fullName, resetLink);

      res.status(200).json({
        status: "success",
        message: "If that email is registered, password recovery instructions have been sent.",
        devResetLink: process.env.NODE_ENV === "development" ? resetLink : undefined,
      });
    } catch (err: any) {
      console.error("[AUTH FORGOT PASSWORD ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to process password recovery.",
      });
    }
  }

  /**
   * GET /api/auth/invitation/:token
   * Validates a staff onboarding token and returns prefilled coordinator details
   */
  static async verifyInvitation(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.params;

      if (!token) {
        res.status(400).json({
          status: "fail",
          message: "Invitation token is required.",
        });
        return;
      }

      const decoded = AuthService.verifyToken(token) as { userId: number; email: string } | null;
      if (!decoded || !decoded.userId) {
        res.status(400).json({
          status: "fail",
          message: "This invitation link is invalid or has expired.",
        });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { userId: decoded.userId },
        include: {
          role: true,
          cellCoordinator: {
            include: { cell: true },
          },
        },
      });

      if (!user) {
        res.status(404).json({
          status: "fail",
          message: "Staff account not found.",
        });
        return;
      }

      if (user.status === "ARCHIVED" || user.status === "INACTIVE") {
        res.status(403).json({
          status: "fail",
          message: "This staff invitation has been revoked or deactivated.",
        });
        return;
      }

      const roleDisplay =
        user.role.name === Role.SUPER_ADMIN
          ? "Super Administrator"
          : user.role.name === Role.COLLEGE_ADMIN
            ? "College Administrator"
            : "Cell Coordinator";

      res.status(200).json({
        status: "success",
        data: {
          fullName: user.fullName,
          email: user.email,
          role: roleDisplay,
          assignedCell: user.cellCoordinator?.cell?.name || "General Academic Cell",
          cellCode: user.cellCoordinator?.cell?.code || "GENERAL",
          alreadyActivated: user.status === "ACTIVE",
        },
      });
    } catch (err: any) {
      console.error("[AUTH VERIFY INVITATION ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to verify invitation.",
      });
    }
  }

  /**
   * Shared helper: validates a recovery/onboarding JWT and ensures target account is active/usable.
   */
  private static async resolveTokenTargetUser(
    token: string,
    res: Response,
    invalidTokenMessage: string
  ) {
    const decoded = AuthService.verifyToken(token) as {
      userId: number;
      email: string;
      purpose?: string;
    } | null;

    if (!decoded || !decoded.userId) {
      res.status(400).json({ status: "fail", message: invalidTokenMessage });
      return null;
    }

    const existing = await prisma.user.findUnique({ where: { userId: decoded.userId } });
    if (!existing) {
      res.status(404).json({ status: "fail", message: "Account not found." });
      return null;
    }

    if (existing.status === "ARCHIVED" || existing.status === "INACTIVE") {
      res.status(403).json({
        status: "fail",
        message: "This account has been deactivated or archived. Please contact administration.",
      });
      return null;
    }

    return { existing, decoded };
  }

  /**
   * POST /api/auth/onboarding/complete
   * Sets initial password for invited staff and activates account status
   */
  static async completeStaffOnboarding(req: Request, res: Response): Promise<void> {
    try {
      const { token, password }: StaffOnboardingInput = req.body;
      const clientIp =
        (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";

      const resolved = await AuthController.resolveTokenTargetUser(
        token,
        res,
        "This onboarding link is invalid or has expired."
      );
      if (!resolved) return;

      const { existing, decoded } = resolved;

      if (decoded.purpose === "password_reset") {
        res.status(400).json({
          status: "fail",
          message: "Invalid token type for staff onboarding.",
        });
        return;
      }

      if (existing.status !== "INVITED") {
        res.status(409).json({
          status: "fail",
          message: "This staff invitation has already been used. Please sign in directly.",
        });
        return;
      }

      const newHash = await AuthService.hashPassword(password);

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { userId: existing.userId },
          data: {
            passwordHash: newHash,
            status: "ACTIVE",
          },
        });

        await tx.auditLog.create({
          data: {
            userId: existing.userId,
            action: AuditAction.ROLE_CHANGED,
            entityType: "User",
            entityId: existing.userId,
            details: JSON.stringify({
              event: "STAFF_ONBOARDING_COMPLETED",
              previousStatus: existing.status,
              newStatus: "ACTIVE",
            }),
            ipAddress: clientIp.slice(0, 45),
          },
        });

        await NotificationService.notifyAdmins(
          {
            title: "Staff Onboarding Completed",
            message: `${existing.fullName} (${existing.email}) activated their faculty account.`,
            type: "SUCCESS",
            link: "/admin/staff?tab=staff",
          },
          tx
        );
      });

      res.status(200).json({
        status: "success",
        message: "Staff account activated successfully. You may now sign in.",
      });
    } catch (err: any) {
      console.error("[AUTH STAFF ONBOARDING ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to activate staff account.",
      });
    }
  }

  /**
   * POST /api/auth/reset-password
   * Sets new password using a validated recovery token
   */
  static async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token, password }: ResetPasswordInput = req.body;

      const resolved = await AuthController.resolveTokenTargetUser(
        token,
        res,
        "Password reset link is invalid or has expired."
      );
      if (!resolved) return;

      const { existing } = resolved;
      const newHash = await AuthService.hashPassword(password);

      await prisma.user.update({
        where: { userId: existing.userId },
        data: {
          passwordHash: newHash,
          ...(existing.status === "INVITED" ? { status: "ACTIVE" } : {}),
        },
      });

      res.status(200).json({
        status: "success",
        message: "Password updated successfully. You may now sign in.",
      });
    } catch (err: any) {
      console.error("[AUTH RESET PASSWORD ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to reset password.",
      });
    }
  }

  /**
   * GET /api/auth/registration-status
   * Public check for registration verification status using referenceId or email
   */
  static async getRegistrationStatus(req: Request, res: Response): Promise<void> {
    try {
      const referenceId = (req.query.referenceId as string)?.trim().toUpperCase();
      const email = (req.query.email as string)?.trim().toLowerCase();

      let alumniId: number | null = null;
      if (referenceId && referenceId.startsWith("AL-")) {
        const parsed = parseInt(referenceId.replace("AL-", ""), 10);
        if (!isNaN(parsed)) {
          alumniId = parsed;
        }
      }

      let profile: any = null;

      if (alumniId) {
        profile = await prisma.alumniProfile.findUnique({
          where: { alumniId },
          include: { user: true },
        });
      } else if (email) {
        const user = await prisma.user.findUnique({
          where: { email },
          include: { alumniProfile: true },
        });
        if (user && user.alumniProfile) {
          profile = { ...user.alumniProfile, user };
        }
      }

      if (!profile) {
        res.status(404).json({
          status: "fail",
          message: "Registration record not found.",
        });
        return;
      }

      // Include editable contact/enrollment fields only if the request carries a matching session
      let isSelf = false;
      const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
      const bearerToken = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.split(" ")[1]
        : undefined;
      const rawToken = cookieToken || bearerToken;
      if (rawToken) {
        try {
          const decoded = AuthService.verifyToken(rawToken);
          isSelf = decoded?.userId === profile.userId;
        } catch {
          isSelf = false;
        }
      }

      res.status(200).json({
        status: "success",
        data: {
          referenceId: `AL-${String(profile.alumniId).padStart(4, "0")}`,
          fullName: profile.user.fullName,
          email: profile.user.email,
          program: profile.program,
          graduationYear: profile.graduationYear,
          ...(isSelf
            ? {
                phone: profile.user.phone,
                enrollmentNo: profile.enrollmentNo,
              }
            : {}),
          submittedAt: profile.createdAt.toISOString(),
          verificationStatus: profile.verificationStatus,
          verificationNote: profile.verificationNote || null,
          isVerified: profile.verificationStatus === "VERIFIED",
        },
      });
    } catch (err: any) {
      console.error("[REGISTRATION STATUS CHECK ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to check status" });
    }
  }

  /**
   * PATCH /api/auth/registration-resubmit
   * Allows an alumnus whose verification status is CHANGES_REQUESTED to update and resubmit details.
   */
  static async resubmitRegistration(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ status: "fail", message: "Authentication required." });
        return;
      }

      const { fullName, phone, program, graduationYear, enrollmentNo, note }: AlumniResubmitInput =
        req.body;

      const userRecord = await prisma.user.findUnique({
        where: { userId: req.user.userId },
        include: {
          role: true,
          alumniProfile: true,
        },
      });

      const existingProfile = userRecord?.alumniProfile ?? null;

      let hasEnrollmentConflict = false;
      if (existingProfile) {
        const conflict = await prisma.alumniProfile.findFirst({
          where: {
            enrollmentNo,
            NOT: { alumniId: existingProfile.alumniId },
          },
          select: { alumniId: true },
        });
        hasEnrollmentConflict = Boolean(conflict);
      }

      const guard = validateResubmissionEligibility(
        userRecord && existingProfile
          ? {
              roleName: userRecord.role.name,
              verificationStatus: existingProfile.verificationStatus,
              hasEnrollmentConflict,
            }
          : null
      );

      if (!guard.ok) {
        res.status(guard.statusCode).json({ status: "fail", message: guard.message });
        return;
      }

      const clientIp =
        (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
      const resubmittedNote = note?.trim() ? `Alumnus resubmitted: ${note.trim()}` : null;

      const updated = await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
          where: { userId: userRecord!.userId },
          data: {
            fullName,
            phone,
          },
        });

        const updatedProfile = await tx.alumniProfile.update({
          where: { alumniId: existingProfile!.alumniId },
          data: {
            program,
            graduationYear,
            enrollmentNo,
            verificationStatus: "PENDING",
            verificationNote: resubmittedNote,
          },
        });

        await tx.auditLog.create({
          data: {
            userId: userRecord!.userId,
            action: AuditAction.PROFILE_UPDATED,
            entityType: "AlumniProfile",
            entityId: existingProfile!.alumniId,
            details: JSON.stringify({
              event: "REGISTRATION_RESUBMITTED",
              program,
              graduationYear,
              enrollmentNo,
              note: note?.trim() || null,
            }),
            ipAddress: clientIp.slice(0, 45),
          },
        });

        await NotificationService.notifyAdmins(
          {
            title: "Registration Changes Resubmitted",
            message: `${fullName} (${program} '${String(graduationYear).slice(-2)}) updated registration details and resubmitted for review.`,
            type: "INFO",
            link: `/admin/verifications/${existingProfile!.alumniId}`,
          },
          tx
        );

        return { updatedUser, updatedProfile };
      });

      res.status(200).json({
        status: "success",
        message: "Registration details updated and resubmitted for verification.",
        data: {
          referenceId: `AL-${String(updated.updatedProfile.alumniId).padStart(4, "0")}`,
          fullName: updated.updatedUser.fullName,
          email: updated.updatedUser.email,
          phone: updated.updatedUser.phone,
          program: updated.updatedProfile.program,
          graduationYear: updated.updatedProfile.graduationYear,
          enrollmentNo: updated.updatedProfile.enrollmentNo,
          submittedAt: updated.updatedProfile.createdAt.toISOString(),
          verificationStatus: updated.updatedProfile.verificationStatus,
          verificationNote: updated.updatedProfile.verificationNote || null,
        },
      });
    } catch (err: unknown) {
      console.error("[AUTH RESUBMIT REGISTRATION ERROR]:", err);
      res.status(500).json({
        status: "error",
        message: "Failed to resubmit registration details. Please try again.",
      });
    }
  }
}
