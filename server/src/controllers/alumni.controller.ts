import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { NotificationService } from "../services/notification.service.js";
import {
  buildAlumniDirectoryWhere,
  matchesSkillQuery,
  parsePositiveIntQuery,
} from "../utils/alumni-query.js";
import {
  AdminAdjustPointsInput,
  AdminAlumniStatusInput,
  AdminAlumniUpdateInput,
  AuditAction,
  Role,
} from "@almalink/shared";

export class AlumniController {
  private static getClientIp(req: Request): string {
    return (
      ((req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1")
        .split(",")[0]
        ?.trim()
        .slice(0, 45) || "127.0.0.1"
    );
  }

  private static parsePositiveId(raw: string): number | null {
    return parsePositiveIntQuery(raw) ?? null;
  }
  /**
   * GET /api/alumni/profile
   * Returns current logged-in alumnus full profile
   */
  static async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: "fail", message: "Not authenticated" });
        return;
      }

      const profile = await prisma.alumniProfile.findUnique({
        where: { userId },
        include: {
          user: {
            select: {
              userId: true,
              fullName: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
            },
          },
        },
      });

      if (!profile) {
        res.status(404).json({ status: "fail", message: "Alumni profile not found." });
        return;
      }

      res.status(200).json({
        status: "success",
        data: {
          alumniId: profile.alumniId,
          userId: profile.userId,
          fullName: profile.user.fullName,
          email: profile.user.email,
          phone: profile.user.phone,
          enrollmentNo: profile.enrollmentNo,
          program: profile.program,
          graduationYear: profile.graduationYear,
          organization: profile.organization,
          designation: profile.designation,
          industry: profile.industry,
          linkedinUrl: profile.linkedinUrl,
          experienceYears: profile.experienceYears,
          skills: Array.isArray(profile.skills) ? profile.skills : [],
          expertise: Array.isArray(profile.expertise) ? profile.expertise : [],
          preferredActivities: Array.isArray(profile.preferredActivities)
            ? profile.preferredActivities
            : [],
          preferredFormat: profile.preferredFormat,
          availability: profile.availability,
          areaOfInterest: profile.areaOfInterest,
          willingToParticipate: profile.willingToParticipate,
          profileCompleted: profile.profileCompleted,
          verificationStatus: profile.verificationStatus,
        },
      });
    } catch (err: unknown) {
      console.error("[ALUMNI GET PROFILE ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to fetch profile." });
    }
  }

  /**
   * PATCH /api/alumni/profile
   * Updates profile fields and persists changes to database
   */
  static async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: "fail", message: "Not authenticated" });
        return;
      }

      const existing = await prisma.alumniProfile.findUnique({
        where: { userId },
        include: { user: true },
      });

      if (!existing) {
        res.status(404).json({ status: "fail", message: "Alumni profile not found." });
        return;
      }

      const {
        fullName,
        phone,
        organization,
        designation,
        industry,
        linkedinUrl,
        experienceYears,
        skills,
        expertise,
        preferredActivities,
        preferredFormat,
        availability,
        areaOfInterest,
        willingToParticipate,
      } = req.body;

      const clientIp =
        (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";

      const updated = await prisma.$transaction(async (tx) => {
        // 1. Update user info if name or phone changed
        if (fullName || phone) {
          await tx.user.update({
            where: { userId },
            data: {
              ...(fullName ? { fullName: String(fullName).trim() } : {}),
              ...(phone ? { phone: String(phone).trim() } : {}),
            },
          });
        }

        // 2. Update profile
        const newProfile = await tx.alumniProfile.update({
          where: { userId },
          data: {
            organization:
              organization !== undefined ? String(organization).trim() : existing.organization,
            designation:
              designation !== undefined ? String(designation).trim() : existing.designation,
            industry: industry !== undefined ? String(industry).trim() : existing.industry,
            linkedinUrl:
              linkedinUrl !== undefined ? String(linkedinUrl).trim() : existing.linkedinUrl,
            experienceYears:
              experienceYears !== undefined
                ? Number(experienceYears) || null
                : existing.experienceYears,
            skills: skills !== undefined ? skills : existing.skills,
            expertise: expertise !== undefined ? expertise : existing.expertise,
            preferredActivities:
              preferredActivities !== undefined
                ? preferredActivities
                : existing.preferredActivities,
            preferredFormat:
              preferredFormat !== undefined
                ? String(preferredFormat).trim()
                : existing.preferredFormat,
            availability:
              availability !== undefined ? String(availability).trim() : existing.availability,
            areaOfInterest:
              areaOfInterest !== undefined
                ? String(areaOfInterest).trim()
                : existing.areaOfInterest,
            willingToParticipate:
              willingToParticipate !== undefined
                ? Boolean(willingToParticipate)
                : existing.willingToParticipate,
            profileCompleted: true,
          },
          include: {
            user: {
              select: {
                userId: true,
                fullName: true,
                email: true,
                phone: true,
              },
            },
          },
        });

        // 3. Audit Log
        await tx.auditLog.create({
          data: {
            userId,
            action: AuditAction.PROFILE_UPDATED,
            entityType: "AlumniProfile",
            entityId: existing.alumniId,
            details: JSON.stringify({
              updatedAt: new Date().toISOString(),
              organization: newProfile.organization,
              designation: newProfile.designation,
            }),
            ipAddress: clientIp.slice(0, 45),
          },
        });

        if (!existing.profileCompleted) {
          await NotificationService.createNotification(
            {
              userId,
              title: "Profile Completed",
              message:
                "Your professional details and expertise tags are now active for IMCC event matchmaking.",
              type: "SUCCESS",
              link: "/alumni/home",
            },
            tx
          );
        }

        return newProfile;
      });

      res.status(200).json({
        status: "success",
        message: "Profile updated successfully.",
        data: {
          alumniId: updated.alumniId,
          userId: updated.userId,
          fullName: updated.user.fullName,
          email: updated.user.email,
          phone: updated.user.phone,
          enrollmentNo: updated.enrollmentNo,
          program: updated.program,
          graduationYear: updated.graduationYear,
          organization: updated.organization,
          designation: updated.designation,
          industry: updated.industry,
          linkedinUrl: updated.linkedinUrl,
          experienceYears: updated.experienceYears,
          skills: Array.isArray(updated.skills) ? updated.skills : [],
          expertise: Array.isArray(updated.expertise) ? updated.expertise : [],
          preferredActivities: Array.isArray(updated.preferredActivities)
            ? updated.preferredActivities
            : [],
          preferredFormat: updated.preferredFormat,
          availability: updated.availability,
          areaOfInterest: updated.areaOfInterest,
          willingToParticipate: updated.willingToParticipate,
          profileCompleted: updated.profileCompleted,
          verificationStatus: updated.verificationStatus,
        },
      });
    } catch (err: unknown) {
      console.error("[ALUMNI UPDATE PROFILE ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to update profile." });
    }
  }

  /**
   * GET /api/alumni/dashboard
   * Returns aggregated dashboard metrics, next campus visit, pending invitations,
   * and contribution history for logged-in alumnus
   */
  static async getDashboard(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: "fail", message: "Not authenticated" });
        return;
      }

      const profile = await prisma.alumniProfile.findUnique({
        where: { userId },
        include: {
          user: {
            select: { fullName: true, email: true },
          },
        },
      });

      if (!profile) {
        res.status(404).json({ status: "fail", message: "Alumni profile not found." });
        return;
      }

      // Fetch participations (verified attendance records)
      const participations = await prisma.participation.findMany({
        where: { alumniId: profile.alumniId },
        include: {
          activity: {
            include: {
              cell: { select: { name: true, code: true } },
              category: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      // Fetch all invitations
      const invitations = await prisma.invitation.findMany({
        where: { alumniId: profile.alumniId },
        include: {
          activity: {
            include: {
              cell: { select: { name: true, code: true } },
              category: { select: { name: true } },
              creator: { select: { fullName: true } },
            },
          },
        },
        orderBy: { sentAt: "desc" },
      });

      // 1. Calculate Metrics (only verified non-rejected entries count toward approved totals)
      const attendedParticipations = participations.filter((p) => p.attended);
      const approvedParticipations = attendedParticipations.filter(
        (p) => p.verifiedAt !== null && p.completionStatus !== "REJECTED"
      );
      const approvedContributions = approvedParticipations.length;
      const approvedPoints = approvedParticipations.reduce((sum, p) => sum + p.pointsAwarded, 0);

      // Pending invitations awaiting RSVP
      const pendingInvitations = invitations.filter((i) => i.status === "SENT");
      const pendingCount = pendingInvitations.length;

      // 2. Next Campus Visit: Earliest upcoming event where invitation was accepted
      const acceptedUpcoming = invitations
        .filter((i) => i.status === "ACCEPTED" && new Date(i.activity.startAt) >= new Date())
        .sort(
          (a, b) => new Date(a.activity.startAt).getTime() - new Date(b.activity.startAt).getTime()
        );

      const nextVisit = acceptedUpcoming[0]
        ? {
            activityId: acceptedUpcoming[0].activity.activityId,
            title: acceptedUpcoming[0].activity.title,
            cellName: acceptedUpcoming[0].activity.cell.name,
            categoryName: acceptedUpcoming[0].activity.category.name,
            startAt: acceptedUpcoming[0].activity.startAt.toISOString(),
            endAt: acceptedUpcoming[0].activity.endAt.toISOString(),
            venue: acceptedUpcoming[0].activity.venue,
            coordinatorName:
              acceptedUpcoming[0].activity.creator?.fullName || "Faculty Coordinator",
          }
        : null;

      // 3. Waiting Invitation (newest pending invite needing RSVP)
      const waitingInvite = pendingInvitations[0]
        ? {
            invitationId: pendingInvitations[0].invitationId,
            activityId: pendingInvitations[0].activity.activityId,
            title: pendingInvitations[0].activity.title,
            cellName: pendingInvitations[0].activity.cell.name,
            categoryName: pendingInvitations[0].activity.category.name,
            startAt: pendingInvitations[0].activity.startAt.toISOString(),
            responseDeadline: pendingInvitations[0].responseDeadline.toISOString(),
            expectedRole: pendingInvitations[0].expectedRole,
          }
        : null;

      // 4. Contribution History Table List
      const contributionHistory = attendedParticipations.map((p) => {
        const isRejected = p.completionStatus === "REJECTED";
        return {
          participationId: p.participationId,
          date: p.createdAt.toISOString(),
          activityTitle: p.activity.title,
          cellName: p.activity.cell.name,
          categoryName: p.activity.category.name,
          points: isRejected ? 0 : p.verifiedAt ? p.pointsAwarded : p.activity.pointsWeight,
          status: isRejected ? "Rejected" : p.verifiedAt ? "Approved" : "Pending",
        };
      });

      // 5. Pending Records List (accepted invitations pending event completion / attendance)
      const pendingRecords = invitations
        .filter((i) => i.status === "ACCEPTED")
        .map((i) => ({
          invitationId: i.invitationId,
          date: i.activity.startAt.toISOString(),
          activityTitle: i.activity.title,
          cellName: i.activity.cell.name,
          categoryName: i.activity.category.name,
          points: i.activity.pointsWeight,
          status: "Pending Attendance Review",
        }));

      res.status(200).json({
        status: "success",
        data: {
          fullName: profile.user.fullName,
          program: profile.program,
          graduationYear: profile.graduationYear,
          verificationStatus: profile.verificationStatus,
          approvedContributions,
          approvedPoints,
          pendingCount,
          nextCampusVisit: nextVisit,
          waitingInvitation: waitingInvite,
          contributionHistory,
          pendingRecords,
        },
      });
    } catch (err: unknown) {
      console.error("[ALUMNI GET DASHBOARD ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to fetch dashboard data." });
    }
  }

  /**
   * GET /api/alumni
   * Returns list of alumni with filters and pagination for Admin / Coordinator Directory
   */
  static async listAlumni(req: Request, res: Response): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
      const skill = typeof req.query.skill === "string" ? req.query.skill.trim() : "";
      const where = buildAlumniDirectoryWhere(req.query);

      const include = {
        user: {
          select: {
            userId: true,
            fullName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
          },
        },
        participations: {
          where: {
            completionStatus: { not: "REJECTED" },
            OR: [{ attended: true }, { pointsAwarded: { gt: 0 } }],
          },
          select: { pointsAwarded: true },
        },
      };

      const [rawProfiles, rawTotal] = await Promise.all([
        prisma.alumniProfile.findMany({
          where,
          include,
          orderBy: { graduationYear: "desc" },
          ...(skill ? {} : { skip: (page - 1) * limit, take: limit }),
        }),
        skill ? Promise.resolve(0) : prisma.alumniProfile.count({ where }),
      ]);

      const filteredProfiles = skill
        ? rawProfiles.filter((p) => matchesSkillQuery(p.skills, p.expertise, skill))
        : rawProfiles;
      const total = skill ? filteredProfiles.length : rawTotal;
      const profiles = skill
        ? filteredProfiles.slice((page - 1) * limit, page * limit)
        : filteredProfiles;

      const data = profiles.map((p) => {
        const totalPoints = p.participations.reduce((acc, curr) => acc + curr.pointsAwarded, 0);
        return {
          alumniId: p.alumniId,
          userId: p.userId,
          fullName: p.user.fullName,
          email: p.user.email,
          phone: p.user.phone,
          avatarUrl: p.user.avatarUrl,
          userStatus: p.user.status,
          enrollmentNo: p.enrollmentNo,
          program: p.program,
          graduationYear: p.graduationYear,
          organization: p.organization,
          designation: p.designation,
          industry: p.industry,
          skills: Array.isArray(p.skills) ? p.skills : [],
          expertise: Array.isArray(p.expertise) ? p.expertise : [],
          verificationStatus: p.verificationStatus,
          totalPoints,
          participationsCount: p.participations.length,
        };
      });

      res.status(200).json({
        status: "success",
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err: unknown) {
      console.error("[ALUMNI LIST ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to list alumni." });
    }
  }

  /**
   * GET /api/alumni/:id
   * Get single alumnus detail by alumniId
   */
  static async getAlumniById(req: Request, res: Response): Promise<void> {
    try {
      const alumniId = AlumniController.parsePositiveId(req.params.id);
      if (!alumniId) {
        res.status(400).json({ status: "fail", message: "Invalid alumni ID." });
        return;
      }

      const profile = await prisma.alumniProfile.findUnique({
        where: { alumniId },
        include: {
          user: {
            select: {
              userId: true,
              fullName: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
            },
          },
          participations: {
            include: {
              activity: {
                select: {
                  activityId: true,
                  title: true,
                  startAt: true,
                  category: { select: { name: true } },
                  cell: { select: { name: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!profile) {
        res.status(404).json({ status: "fail", message: "Alumnus not found." });
        return;
      }

      const totalPoints = profile.participations.reduce(
        (sum: number, p: any) => sum + (p.pointsAwarded || 0),
        0
      );

      res.status(200).json({
        status: "success",
        data: {
          alumniId: profile.alumniId,
          userId: profile.userId,
          fullName: profile.user.fullName,
          email: profile.user.email,
          phone: profile.user.phone,
          avatarUrl: profile.user.avatarUrl,
          userStatus: profile.user.status,
          enrollmentNo: profile.enrollmentNo,
          program: profile.program,
          graduationYear: profile.graduationYear,
          organization: profile.organization,
          designation: profile.designation,
          industry: profile.industry,
          linkedinUrl: profile.linkedinUrl,
          experienceYears: profile.experienceYears,
          skills: Array.isArray(profile.skills) ? profile.skills : [],
          expertise: Array.isArray(profile.expertise) ? profile.expertise : [],
          preferredActivities: Array.isArray(profile.preferredActivities)
            ? profile.preferredActivities
            : [],
          preferredFormat: profile.preferredFormat,
          availability: profile.availability,
          areaOfInterest: profile.areaOfInterest,
          verificationStatus: profile.verificationStatus,
          totalPoints,
          participations: profile.participations.map((p: any) => ({
            participationId: p.participationId,
            activityId: p.activityId,
            activityTitle: p.activity.title,
            activityType: p.activity.category?.name || "General Activity",
            cellName: p.activity.cell?.name,
            date: p.activity.startAt,
            pointsAwarded: p.pointsAwarded,
            attended: p.attended,
            verifiedAt: p.verifiedAt,
          })),
        },
      });
    } catch (err: unknown) {
      console.error("[ALUMNI GET BY ID ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to fetch alumnus details." });
    }
  }

  /**
   * PATCH /api/alumni/:id
   * Admin edits an alumnus profile & contact metadata
   */
  static async updateAlumniByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const adminUserId = req.user?.userId;
      const alumniId = AlumniController.parsePositiveId(req.params.id);
      if (!adminUserId || !alumniId) {
        res.status(400).json({ status: "fail", message: "Invalid request parameters." });
        return;
      }

      const existing = await prisma.alumniProfile.findUnique({
        where: { alumniId },
        include: { user: { select: { userId: true, fullName: true, phone: true } } },
      });

      if (!existing) {
        res.status(404).json({ status: "fail", message: "Alumnus not found." });
        return;
      }

      const payload = req.body as AdminAlumniUpdateInput;
      const clientIp = AlumniController.getClientIp(req);

      const updated = await prisma.$transaction(async (tx) => {
        if (payload.fullName !== undefined || payload.phone !== undefined) {
          await tx.user.update({
            where: { userId: existing.userId },
            data: {
              ...(payload.fullName !== undefined ? { fullName: payload.fullName.trim() } : {}),
              ...(payload.phone !== undefined ? { phone: payload.phone.trim() } : {}),
            },
          });
        }

        const nextProfile = await tx.alumniProfile.update({
          where: { alumniId },
          data: {
            ...(payload.program !== undefined ? { program: payload.program.trim() } : {}),
            ...(payload.graduationYear !== undefined
              ? { graduationYear: payload.graduationYear }
              : {}),
            ...(payload.organization !== undefined
              ? { organization: payload.organization.trim() || null }
              : {}),
            ...(payload.designation !== undefined
              ? { designation: payload.designation.trim() || null }
              : {}),
            ...(payload.industry !== undefined
              ? { industry: payload.industry.trim() || null }
              : {}),
            ...(payload.linkedinUrl !== undefined
              ? { linkedinUrl: payload.linkedinUrl.trim() || null }
              : {}),
            ...(payload.experienceYears !== undefined
              ? { experienceYears: payload.experienceYears }
              : {}),
            ...(payload.skills !== undefined ? { skills: payload.skills } : {}),
            ...(payload.expertise !== undefined ? { expertise: payload.expertise } : {}),
            ...(payload.preferredActivities !== undefined
              ? { preferredActivities: payload.preferredActivities }
              : {}),
            ...(payload.preferredFormat !== undefined
              ? { preferredFormat: payload.preferredFormat }
              : {}),
            ...(payload.availability !== undefined
              ? { availability: payload.availability.trim() || null }
              : {}),
            ...(payload.areaOfInterest !== undefined
              ? { areaOfInterest: payload.areaOfInterest.trim() || null }
              : {}),
            ...(payload.willingToParticipate !== undefined
              ? { willingToParticipate: payload.willingToParticipate }
              : {}),
          },
          include: {
            user: {
              select: {
                userId: true,
                fullName: true,
                email: true,
                phone: true,
                status: true,
              },
            },
          },
        });

        await tx.auditLog.create({
          data: {
            userId: adminUserId,
            action: AuditAction.PROFILE_UPDATED,
            entityType: "AlumniProfile",
            entityId: alumniId,
            details: JSON.stringify({
              updatedByAdmin: true,
              fields: Object.keys(payload),
            }),
            ipAddress: clientIp,
          },
        });

        return nextProfile;
      });

      res.status(200).json({
        status: "success",
        message: "Alumnus profile updated successfully.",
        data: {
          alumniId: updated.alumniId,
          fullName: updated.user.fullName,
          phone: updated.user.phone,
          userStatus: updated.user.status,
          program: updated.program,
          graduationYear: updated.graduationYear,
          organization: updated.organization,
          designation: updated.designation,
          industry: updated.industry,
          linkedinUrl: updated.linkedinUrl,
        },
      });
    } catch (err: unknown) {
      console.error("[ADMIN UPDATE ALUMNI ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to update alumnus profile." });
    }
  }

  /**
   * PATCH /api/alumni/:id/status
   * Admin activates or deactivates (archives) an alumnus account
   */
  static async updateAlumniStatus(req: Request, res: Response): Promise<void> {
    try {
      const adminUserId = req.user?.userId;
      const alumniId = AlumniController.parsePositiveId(req.params.id);
      if (!adminUserId || !alumniId) {
        res.status(400).json({ status: "fail", message: "Invalid request parameters." });
        return;
      }

      const existing = await prisma.alumniProfile.findUnique({
        where: { alumniId },
        include: { user: { select: { userId: true, fullName: true, status: true } } },
      });

      if (!existing) {
        res.status(404).json({ status: "fail", message: "Alumnus not found." });
        return;
      }

      const { status: nextStatus, reason } = req.body as AdminAlumniStatusInput;
      const clientIp = AlumniController.getClientIp(req);
      const previousStatus = existing.user.status;

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { userId: existing.userId },
          data: { status: nextStatus },
        });

        await tx.auditLog.create({
          data: {
            userId: adminUserId,
            action: AuditAction.ROLE_CHANGED,
            entityType: "User",
            entityId: existing.userId,
            details: JSON.stringify({
              alumniId,
              alumniName: existing.user.fullName,
              previousStatus,
              newStatus: nextStatus,
              reason: reason || null,
            }),
            ipAddress: clientIp,
          },
        });

        if (nextStatus === "ACTIVE" && previousStatus !== "ACTIVE") {
          await NotificationService.createNotification(
            {
              userId: existing.userId,
              title: "Account Reactivated",
              message: "Your IMCC AlmaLink account has been reactivated by administration.",
              type: "SUCCESS",
              link: "/alumni/home",
            },
            tx
          );
        }
      });

      res.status(200).json({
        status: "success",
        message:
          nextStatus === "ARCHIVED"
            ? "Alumnus account deactivated successfully."
            : "Alumnus account reactivated successfully.",
        data: { alumniId, userStatus: nextStatus },
      });
    } catch (err: unknown) {
      console.error("[ADMIN ALUMNI STATUS ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to update account status." });
    }
  }

  /**
   * PATCH /api/alumni/:id/points
   * Admin adjusts points for an existing participation record with a mandatory audit reason
   */
  static async adjustAlumniPoints(req: Request, res: Response): Promise<void> {
    try {
      const adminUserId = req.user?.userId;
      const alumniId = AlumniController.parsePositiveId(req.params.id);
      if (!adminUserId || !alumniId) {
        res.status(400).json({ status: "fail", message: "Invalid request parameters." });
        return;
      }

      const { participationId, newPoints, reason } = req.body as AdminAdjustPointsInput;
      const participation = await prisma.participation.findFirst({
        where: { participationId, alumniId },
        include: {
          activity: { select: { title: true } },
          alumni: { include: { user: { select: { userId: true, fullName: true } } } },
        },
      });

      if (!participation) {
        res.status(404).json({
          status: "fail",
          message: "Participation record not found for this alumnus.",
        });
        return;
      }

      const previousPoints = participation.pointsAwarded;
      const delta = newPoints - previousPoints;
      const clientIp = AlumniController.getClientIp(req);

      await prisma.$transaction(async (tx) => {
        await tx.participation.update({
          where: { participationId },
          data: {
            pointsAwarded: newPoints,
            verifiedById: adminUserId,
            verifiedAt: new Date(),
          },
        });

        await tx.auditLog.create({
          data: {
            userId: adminUserId,
            action: AuditAction.POINTS_ADJUSTED,
            entityType: "Participation",
            entityId: participationId,
            details: JSON.stringify({
              alumniId,
              alumniName: participation.alumni.user.fullName,
              activityTitle: participation.activity.title,
              previousPoints,
              newPoints,
              delta,
              reason,
            }),
            ipAddress: clientIp,
          },
        });

        await NotificationService.createNotification(
          {
            userId: participation.alumni.user.userId,
            title: "Contribution Points Adjusted",
            message: `Points for "${participation.activity.title}" were updated from ${previousPoints} to ${newPoints} pts. Reason: ${reason}`,
            type: "INFO",
            link: "/alumni/home",
          },
          tx
        );
      });

      res.status(200).json({
        status: "success",
        message: "Contribution points adjusted and logged cleanly.",
        data: { participationId, previousPoints, newPoints, delta },
      });
    } catch (err: unknown) {
      console.error("[ADMIN ADJUST POINTS ERROR]:", err);
      res.status(500).json({ status: "error", message: "Failed to adjust contribution points." });
    }
  }
}
