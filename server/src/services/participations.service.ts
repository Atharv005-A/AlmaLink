/**
 * participations.service.ts
 * -------------------------------------------------
 * Business logic layer for Module 6: Attendance & Contribution Points Engine.
 *
 * Responsibilities:
 *  - Post-event attendance recording (Attended / Absent)
 *  - Contribution role confirmation & evidence attachment
 *  - Immutable points ledger recording
 *  - Configurable scoring policies (rubric)
 *  - Aggregated points history for alumni
 * -------------------------------------------------
 */

import { prisma } from "../config/prisma.js";
import {
  AuditAction,
  DualSignOffConfigDTO,
  ParticipationRecordDTO,
  RecordParticipationInput,
  ScoringPolicyDTO,
} from "@almalink/shared";
import { NotificationService } from "./notification.service.js";
import {
  DEFAULT_DUAL_SIGN_OFF_THRESHOLD,
  DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY,
  evaluateParticipationVerification,
} from "../utils/participation-verification.js";

// ─── Default IMCC Pune Scoring Rubric Policies ─────────────────────────────────
export const DEFAULT_SCORING_POLICIES = [
  {
    activityType: "Guest Lecture / Keynote Speaker",
    defaultPoints: 20,
    description: "Conducting technical guest lecture or keynote address for IMCC students.",
  },
  {
    activityType: "Hackathon / Competition Judge",
    defaultPoints: 15,
    description: "Evaluating hackathon projects, code competitions, or tech fest entries.",
  },
  {
    activityType: "Mock Interview & Placement Training",
    defaultPoints: 15,
    description: "Conducting 1-on-1 mock technical/HR interviews for placement preparation.",
  },
  {
    activityType: "Student Project Mentorship",
    defaultPoints: 10,
    description: "Ongoing industry mentorship on student major/capstone projects.",
  },
  {
    activityType: "Panelist / Round-Table Discussion",
    defaultPoints: 10,
    description: "Participation in industry panel, tech symposium, or career guidance conclave.",
  },
  {
    activityType: "Cultural / Sports Event Evaluation",
    defaultPoints: 10,
    description: "Judging annual IMCC cultural competitions or coordinating sports leagues.",
  },
];

/**
 * Ensures initial IMCC scoring policies exist in the database.
 */
export async function seedScoringPoliciesIfEmpty(adminUserId = 1): Promise<void> {
  const count = await prisma.scoringPolicy.count({
    where: { activityType: { not: DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY } },
  });
  if (count === 0) {
    for (const policy of DEFAULT_SCORING_POLICIES) {
      await prisma.scoringPolicy.upsert({
        where: { activityType: policy.activityType },
        update: {
          defaultPoints: policy.defaultPoints,
          description: policy.description,
          updatedById: adminUserId,
        },
        create: {
          activityType: policy.activityType,
          defaultPoints: policy.defaultPoints,
          description: policy.description,
          updatedById: adminUserId,
        },
      });
    }
  }
}

export async function getDualSignOffThreshold(): Promise<DualSignOffConfigDTO> {
  const config = await prisma.scoringPolicy.findUnique({
    where: { activityType: DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY },
  });
  return {
    thresholdPoints: config?.defaultPoints ?? DEFAULT_DUAL_SIGN_OFF_THRESHOLD,
    updatedAt: config?.updatedAt.toISOString(),
  };
}

export async function updateDualSignOffThreshold(
  thresholdPoints: number,
  updatedById: number,
  ipAddress = "127.0.0.1"
): Promise<DualSignOffConfigDTO> {
  const saved = await prisma.scoringPolicy.upsert({
    where: { activityType: DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY },
    update: {
      defaultPoints: thresholdPoints,
      description: "Points threshold above which College Admin dual sign-off is required.",
      updatedById,
    },
    create: {
      activityType: DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY,
      defaultPoints: thresholdPoints,
      description: "Points threshold above which College Admin dual sign-off is required.",
      updatedById,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: updatedById,
      action: AuditAction.POINTS_ADJUSTED,
      entityType: "ScoringPolicy",
      entityId: saved.policyId,
      details: JSON.stringify({
        type: "DUAL_SIGN_OFF_THRESHOLD_UPDATED",
        thresholdPoints,
      }),
      ipAddress: ipAddress.slice(0, 45),
    },
  });

  return {
    thresholdPoints: saved.defaultPoints,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/**
 * Record attendance, assign contribution points, and queue Admin dual sign-off when exceeding threshold.
 */
export async function recordAttendance(
  data: RecordParticipationInput,
  verifiedById: number
): Promise<ParticipationRecordDTO> {
  const { thresholdPoints } = await getDualSignOffThreshold();
  const evaluation = evaluateParticipationVerification({
    attended: data.attended,
    pointsAwarded: data.pointsAwarded,
    dualSignOffThreshold: thresholdPoints,
    verifierId: verifiedById,
    requestedCompletionStatus: data.completionStatus,
  });

  const existingParticipation = data.invitationId
    ? await prisma.participation.findUnique({
        where: { invitationId: data.invitationId },
      })
    : await prisma.participation.findFirst({
        where: { activityId: data.activityId, alumniId: data.alumniId },
      });

  const payloadFields = {
    role: data.role,
    contributionType: data.contributionType ?? null,
    attended: data.attended,
    pointsAwarded: evaluation.pointsAwarded,
    evidenceUrl: data.evidenceUrl || null,
    completionStatus: evaluation.completionStatus,
    verifiedById: evaluation.verifiedById,
    verifiedAt: evaluation.verifiedAt,
  };

  const participation = existingParticipation
    ? await prisma.participation.update({
        where: { participationId: existingParticipation.participationId },
        data: payloadFields,
        include: {
          activity: { select: { title: true, cell: { select: { name: true } } } },
          alumni: { select: { user: { select: { fullName: true } } } },
          verifiedBy: { select: { fullName: true } },
        },
      })
    : await prisma.participation.create({
        data: {
          activityId: data.activityId,
          alumniId: data.alumniId,
          invitationId: data.invitationId ?? null,
          ...payloadFields,
        },
        include: {
          activity: { select: { title: true, cell: { select: { name: true } } } },
          alumni: { select: { user: { select: { fullName: true } } } },
          verifiedBy: { select: { fullName: true } },
        },
      });

  if (evaluation.requiresApproval) {
    NotificationService.notifyAdmins({
      title: "High-Points Participation Pending Approval",
      message: `${participation.alumni.user.fullName} was submitted for +${evaluation.pointsAwarded} pts in "${participation.activity.title}" (exceeds ${thresholdPoints} pt threshold).`,
      type: "WARNING",
      link: "/admin/rubric",
    }).catch((err) => {
      console.error("[NOTIFICATION ERROR] Failed to notify admins for dual sign-off:", err);
    });
  }

  return {
    participationId: participation.participationId,
    activityId: participation.activityId,
    activityTitle: participation.activity.title,
    cellName: participation.activity.cell.name,
    alumniId: participation.alumniId,
    alumniName: participation.alumni.user.fullName,
    invitationId: participation.invitationId,
    role: participation.role,
    contributionType: participation.contributionType,
    attended: participation.attended,
    pointsAwarded: participation.pointsAwarded,
    evidenceUrl: participation.evidenceUrl,
    completionStatus: participation.completionStatus,
    requiresApproval: participation.verifiedAt === null && participation.attended,
    verifiedBy: participation.verifiedById,
    verifiedByName: participation.verifiedBy?.fullName ?? null,
    verifiedAt: participation.verifiedAt?.toISOString() ?? null,
  };
}

/**
 * Retrieve participation records for an activity, combined with invitees who accepted.
 */
export async function getActivityParticipations(
  activityId: number
): Promise<ParticipationRecordDTO[]> {
  const records = await prisma.participation.findMany({
    where: { activityId },
    include: {
      activity: { select: { title: true, cell: { select: { name: true } } } },
      alumni: { select: { user: { select: { fullName: true } } } },
      verifiedBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return records.map((p) => ({
    participationId: p.participationId,
    activityId: p.activityId,
    activityTitle: p.activity.title,
    cellName: p.activity.cell.name,
    alumniId: p.alumniId,
    alumniName: p.alumni.user.fullName,
    invitationId: p.invitationId,
    role: p.role,
    contributionType: p.contributionType,
    attended: p.attended,
    pointsAwarded: p.pointsAwarded,
    evidenceUrl: p.evidenceUrl,
    completionStatus: p.completionStatus,
    requiresApproval: p.verifiedAt === null && p.attended,
    verifiedBy: p.verifiedById,
    verifiedByName: p.verifiedBy?.fullName ?? null,
    verifiedAt: p.verifiedAt?.toISOString() ?? null,
  }));
}

/**
 * Retrieve high-point participations awaiting College Admin dual sign-off.
 */
export async function getPendingApprovals(): Promise<ParticipationRecordDTO[]> {
  const records = await prisma.participation.findMany({
    where: {
      attended: true,
      verifiedAt: null,
    },
    include: {
      activity: { select: { title: true, cell: { select: { name: true } } } },
      alumni: { select: { user: { select: { fullName: true } } } },
      verifiedBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return records.map((p) => ({
    participationId: p.participationId,
    activityId: p.activityId,
    activityTitle: p.activity.title,
    cellName: p.activity.cell.name,
    alumniId: p.alumniId,
    alumniName: p.alumni.user.fullName,
    invitationId: p.invitationId,
    role: p.role,
    contributionType: p.contributionType,
    attended: p.attended,
    pointsAwarded: p.pointsAwarded,
    evidenceUrl: p.evidenceUrl,
    completionStatus: p.completionStatus,
    requiresApproval: true,
    verifiedBy: p.verifiedById,
    verifiedByName: p.verifiedBy?.fullName ?? null,
    verifiedAt: null,
  }));
}

/**
 * Approve or reject a high-point participation pending Admin dual sign-off.
 */
export async function reviewPendingParticipation(
  participationId: number,
  adminUserId: number,
  decision: "APPROVE" | "REJECT",
  reason?: string,
  ipAddress = "127.0.0.1"
): Promise<ParticipationRecordDTO> {
  const existing = await prisma.participation.findUnique({
    where: { participationId },
    include: {
      activity: { select: { title: true, cell: { select: { name: true } } } },
      alumni: { select: { userId: true, user: { select: { fullName: true } } } },
    },
  });

  if (!existing) {
    throw new Error("Participation record not found.");
  }

  if (existing.verifiedAt !== null) {
    throw new Error("This participation record has already been verified.");
  }

  const now = new Date();
  const isApproved = decision === "APPROVE";

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.participation.update({
      where: { participationId },
      data: {
        verifiedById: adminUserId,
        verifiedAt: now,
        completionStatus: isApproved ? "COMPLETED" : "REJECTED",
        pointsAwarded: isApproved ? existing.pointsAwarded : 0,
      },
      include: {
        activity: { select: { title: true, cell: { select: { name: true } } } },
        alumni: { select: { user: { select: { fullName: true } } } },
        verifiedBy: { select: { fullName: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        userId: adminUserId,
        action: AuditAction.POINTS_ADJUSTED,
        entityType: "Participation",
        entityId: participationId,
        details: JSON.stringify({
          type: isApproved ? "DUAL_SIGN_OFF_APPROVED" : "DUAL_SIGN_OFF_REJECTED",
          pointsAwarded: record.pointsAwarded,
          reason: reason || null,
        }),
        ipAddress: ipAddress.slice(0, 45),
      },
    });

    await NotificationService.createNotification(
      {
        userId: existing.alumni.userId,
        title: isApproved
          ? "Contribution Points Approved"
          : "Contribution Points Submission Rejected",
        message: isApproved
          ? `College administration approved +${record.pointsAwarded} pts for "${existing.activity.title}".`
          : `Submission for "${existing.activity.title}" was not approved${reason ? `: ${reason}` : "."}`,
        type: isApproved ? "SUCCESS" : "WARNING",
        link: "/alumni/home",
      },
      tx
    );

    return record;
  });

  return {
    participationId: updated.participationId,
    activityId: updated.activityId,
    activityTitle: updated.activity.title,
    cellName: updated.activity.cell.name,
    alumniId: updated.alumniId,
    alumniName: updated.alumni.user.fullName,
    invitationId: updated.invitationId,
    role: updated.role,
    contributionType: updated.contributionType,
    attended: updated.attended,
    pointsAwarded: updated.pointsAwarded,
    evidenceUrl: updated.evidenceUrl,
    completionStatus: updated.completionStatus,
    requiresApproval: false,
    verifiedBy: updated.verifiedById,
    verifiedByName: updated.verifiedBy?.fullName ?? null,
    verifiedAt: updated.verifiedAt?.toISOString() ?? null,
  };
}

/**
 * Retrieve verified contribution points and past activities for an alumnus.
 */
export async function getAlumniPointsHistory(alumniId: number): Promise<{
  totalPoints: number;
  totalActivitiesAttended: number;
  participations: ParticipationRecordDTO[];
}> {
  const records = await prisma.participation.findMany({
    where: {
      alumniId,
      attended: true,
      verifiedAt: { not: null },
      completionStatus: { not: "REJECTED" },
    },
    include: {
      activity: { select: { title: true, cell: { select: { name: true } } } },
      alumni: { select: { user: { select: { fullName: true } } } },
      verifiedBy: { select: { fullName: true } },
    },
    orderBy: { verifiedAt: "desc" },
  });

  const totalPoints = records.reduce((sum, r) => sum + r.pointsAwarded, 0);

  return {
    totalPoints,
    totalActivitiesAttended: records.length,
    participations: records.map((p) => ({
      participationId: p.participationId,
      activityId: p.activityId,
      activityTitle: p.activity.title,
      cellName: p.activity.cell.name,
      alumniId: p.alumniId,
      alumniName: p.alumni.user.fullName,
      invitationId: p.invitationId,
      role: p.role,
      contributionType: p.contributionType,
      attended: p.attended,
      pointsAwarded: p.pointsAwarded,
      evidenceUrl: p.evidenceUrl,
      completionStatus: p.completionStatus,
      verifiedBy: p.verifiedById,
      verifiedByName: p.verifiedBy?.fullName ?? null,
      verifiedAt: p.verifiedAt?.toISOString() ?? null,
    })),
  };
}

/**
 * Retrieve all scoring rubric policies.
 */
export async function getScoringPolicies(): Promise<ScoringPolicyDTO[]> {
  await seedScoringPoliciesIfEmpty();
  const policies = await prisma.scoringPolicy.findMany({
    where: { activityType: { not: DUAL_SIGN_OFF_THRESHOLD_POLICY_KEY } },
    orderBy: { policyId: "asc" },
  });

  return policies.map((p) => ({
    policyId: p.policyId,
    activityType: p.activityType,
    defaultPoints: p.defaultPoints,
    description: p.description,
    updatedById: p.updatedById,
    updatedAt: p.updatedAt.toISOString(),
  }));
}

/**
 * Reset scoring policies and dual sign-off threshold back to institutional defaults.
 */
export async function resetScoringPolicies(adminUserId: number): Promise<ScoringPolicyDTO[]> {
  for (const policy of DEFAULT_SCORING_POLICIES) {
    await prisma.scoringPolicy.upsert({
      where: { activityType: policy.activityType },
      update: {
        defaultPoints: policy.defaultPoints,
        description: policy.description,
        updatedById: adminUserId,
      },
      create: {
        activityType: policy.activityType,
        defaultPoints: policy.defaultPoints,
        description: policy.description,
        updatedById: adminUserId,
      },
    });
  }

  await updateDualSignOffThreshold(DEFAULT_DUAL_SIGN_OFF_THRESHOLD, adminUserId);
  return getScoringPolicies();
}

/**
 * Update an existing scoring policy.
 */
export async function updateScoringPolicy(
  activityType: string,
  defaultPoints: number,
  description?: string,
  updatedById = 1
): Promise<ScoringPolicyDTO> {
  const policy = await prisma.scoringPolicy.upsert({
    where: { activityType },
    update: {
      defaultPoints,
      description: description ?? null,
      updatedById,
    },
    create: {
      activityType,
      defaultPoints,
      description: description ?? null,
      updatedById,
    },
  });

  return {
    policyId: policy.policyId,
    activityType: policy.activityType,
    defaultPoints: policy.defaultPoints,
    description: policy.description,
    updatedById: policy.updatedById,
    updatedAt: policy.updatedAt.toISOString(),
  };
}
