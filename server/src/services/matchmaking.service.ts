/**
 * matchmaking.service.ts
 * -------------------------------------------------
 * Business logic for Module 4: Matchmaking and Invitations.
 *
 * Responsibilities:
 *  1. Calculate tag match percentage between activity requirements and alumni skills:
 *     Match % = (|Event Tags ∩ Alumni Tags| / |Event Tags|) * 100
 *  2. Rank verified alumni so coordinators see best matches first (e.g. 100%, 75%)
 *  3. Bulk dispatch invitations via Email and WhatsApp
 *  4. Retrieve invitation rosters for activity tracking
 *  5. Handle alumni RSVP (Accept / Decline with notes)
 * -------------------------------------------------
 */

import { prisma } from "../config/prisma.js";
import { EmailService } from "./email.service.js";
import {
  assertActivityAllowsInvitations,
  assertInvitationOwnership,
} from "../utils/authorization.js";
import {
  ActivityMatchScore,
  BulkDispatchInvitationsInput,
  RsvpInvitationInput,
} from "@almalink/shared";

// ─── 1. Calculate Match Recommendations for an Activity ──────────────────────
export async function getMatchRecommendations(activityId: number): Promise<ActivityMatchScore[]> {
  const activity = await prisma.activity.findUnique({
    where: { activityId },
    select: { requiredExpertise: true },
  });

  if (!activity) {
    throw new Error("Activity not found.");
  }

  const rawTags = (activity.requiredExpertise as string[]) || [];
  const eventTags = rawTags.map((t) => t.trim().toLowerCase());

  // Fetch verified alumni who are willing to participate
  const alumniProfiles = await prisma.alumniProfile.findMany({
    where: {
      verificationStatus: "VERIFIED",
      willingToParticipate: true,
    },
    include: {
      user: {
        select: {
          fullName: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  const existingInvitations = await prisma.invitation.findMany({
    where: { activityId },
    select: { alumniId: true, status: true },
  });
  const invitationStatusByAlumni = new Map(
    existingInvitations.map((inv) => [inv.alumniId, inv.status])
  );

  // Calculate tag intersection for each alumnus
  const scoredAlumni: ActivityMatchScore[] = alumniProfiles.map((alumnus: any) => {
    const rawSkills = Array.isArray(alumnus.skills) ? (alumnus.skills as string[]) : [];
    const rawExpertise = Array.isArray(alumnus.expertise) ? (alumnus.expertise as string[]) : [];
    const combinedAlumniTags = [...rawSkills, ...rawExpertise].map((t) =>
      String(t).trim().toLowerCase()
    );

    // Find intersection
    const matchedOriginalTags: string[] = [];
    rawTags.forEach((tag) => {
      if (combinedAlumniTags.includes(tag.trim().toLowerCase())) {
        matchedOriginalTags.push(tag);
      }
    });

    const totalRequired = eventTags.length;
    const matchPercentage =
      totalRequired > 0 ? Math.round((matchedOriginalTags.length / totalRequired) * 100) : 0;

    return {
      alumniId: alumnus.alumniId,
      fullName: alumnus.user.fullName,
      organization: alumnus.organization,
      designation: alumnus.designation,
      program: alumnus.program,
      graduationYear: alumnus.graduationYear,
      skills: rawSkills,
      matchedTags: matchedOriginalTags,
      totalRequiredTags: totalRequired,
      matchPercentage,
      availability: alumnus.availability,
      isAvailable: Boolean(alumnus.availability),
      alreadyInvited: invitationStatusByAlumni.has(alumnus.alumniId),
      invitationStatus: invitationStatusByAlumni.get(alumnus.alumniId),
    };
  });

  // Sort by match percentage descending (100% first)
  return scoredAlumni.sort((a, b) => b.matchPercentage - a.matchPercentage);
}

// ─── 2. Bulk Dispatch Invitations ────────────────────────────────────────────
export async function bulkDispatchInvitations(
  payload: BulkDispatchInvitationsInput,
  senderUserId: number,
  clientOrigin = process.env.CLIENT_URL || "http://localhost:5173"
) {
  const {
    activityId,
    alumniIds,
    expectedRole,
    responseDeadline,
    customMessage,
    sendEmail,
    sendWhatsapp,
  } = payload;

  const activity = await prisma.activity.findUnique({
    where: { activityId },
    include: {
      cell: { select: { name: true } },
      category: { select: { name: true } },
    },
  });

  if (!activity) {
    throw new Error("Activity not found.");
  }

  assertActivityAllowsInvitations(activity.status, "dispatch invitations");

  const todayIst = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date()
  );
  if (responseDeadline < todayIst) {
    throw new Error("RSVP response deadline cannot be in the past.");
  }

  const deadlineDate = new Date(responseDeadline);
  const uniqueAlumniIds = Array.from(new Set(alumniIds));

  const existingInvites = await prisma.invitation.findMany({
    where: {
      activityId,
      alumniId: { in: uniqueAlumniIds },
    },
    select: { alumniId: true },
  });
  const alreadyInvitedIds = new Set(existingInvites.map((inv) => inv.alumniId));
  const netNewAlumniIds = uniqueAlumniIds.filter((id) => !alreadyInvitedIds.has(id));

  if (netNewAlumniIds.length === 0) {
    throw new Error("All selected alumni have already been invited to this activity.");
  }

  const invitedProfiles = await prisma.alumniProfile.findMany({
    where: { alumniId: { in: netNewAlumniIds } },
    include: {
      user: {
        select: {
          userId: true,
          fullName: true,
          email: true,
        },
      },
    },
  });

  // Create invitation records and in-app notifications atomically
  const createdInvitations = await prisma.$transaction(async (tx) => {
    const created = await Promise.all(
      netNewAlumniIds.map((alumniId) =>
        tx.invitation.create({
          data: {
            activityId,
            alumniId,
            sentBy: senderUserId,
            expectedRole,
            responseDeadline: deadlineDate,
            sentViaEmail: sendEmail,
            sentViaWhatsapp: sendWhatsapp,
            status: "SENT",
          },
        })
      )
    );

    if (invitedProfiles.length > 0) {
      await tx.notification.createMany({
        data: invitedProfiles.map((profile) => ({
          userId: profile.user.userId,
          title: `Invitation: ${activity.title}`,
          message: `You are invited as ${expectedRole}. Please respond before ${deadlineDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}.`,
          type: "INFO",
          link: "/alumni/invitations",
        })),
      });
    }

    return created;
  });

  if (sendEmail && invitedProfiles.length > 0) {
    const portalLink = `${clientOrigin}/alumni/invitations`;
    Promise.allSettled(
      invitedProfiles.map((profile) =>
        EmailService.sendEventInvitationEmail({
          toEmail: profile.user.email,
          toName: profile.user.fullName,
          activityTitle: activity.title,
          categoryName: activity.category?.name,
          cellName: activity.cell?.name,
          startAt: activity.startAt,
          endAt: activity.endAt,
          venue: activity.venue,
          meetingLink: activity.meetingLink,
          expectedRole,
          responseDeadline: deadlineDate,
          pointsWeight: activity.pointsWeight,
          customMessage,
          portalLink,
        })
      )
    ).catch((err) => {
      console.error("[EMAIL ERROR] Failed while dispatching event invitation emails:", err);
    });
  }

  return createdInvitations;
}

// ─── 3. Get Invitations for a specific Activity (Coordinator Tracking) ───────
export async function getActivityInvitations(activityId: number) {
  const rows = await prisma.invitation.findMany({
    where: { activityId },
    include: {
      activity: {
        select: {
          title: true,
          venue: true,
          startAt: true,
          pointsWeight: true,
          cell: { select: { name: true } },
        },
      },
      alumni: {
        include: {
          user: {
            select: {
              fullName: true,
              email: true,
              phone: true,
            },
          },
        },
      },
    },
    orderBy: { sentAt: "desc" },
  });

  return rows.map((inv) => ({
    invitationId: inv.invitationId,
    activityId: inv.activityId,
    activityTitle: inv.activity.title,
    cellName: inv.activity.cell?.name,
    venue: inv.activity.venue,
    startAt: inv.activity.startAt.toISOString(),
    pointsWeight: inv.activity.pointsWeight,
    alumniId: inv.alumniId,
    alumniName: inv.alumni.user.fullName,
    alumniEmail: inv.alumni.user.email,
    sentBy: inv.sentBy,
    expectedRole: inv.expectedRole,
    responseDeadline: inv.responseDeadline.toISOString().split("T")[0],
    responseNote: inv.responseNote,
    sentViaEmail: inv.sentViaEmail,
    sentViaWhatsapp: inv.sentViaWhatsapp,
    status: inv.status,
    sentAt: inv.sentAt.toISOString(),
    respondedAt: inv.respondedAt ? inv.respondedAt.toISOString() : null,
  }));
}

// ─── 4. Get Invitations for Logged-In Alumnus (Alumni Portal) ─────────────────
export async function getAlumniInvitations(userId: number) {
  const profile = await prisma.alumniProfile.findUnique({
    where: { userId },
  });

  if (!profile) {
    return [];
  }

  const rows = await prisma.invitation.findMany({
    where: { alumniId: profile.alumniId },
    include: {
      activity: {
        include: {
          cell: { select: { name: true, code: true } },
          category: { select: { name: true } },
        },
      },
    },
    orderBy: { sentAt: "desc" },
  });

  return rows.map((inv) => ({
    invitationId: inv.invitationId,
    activityId: inv.activityId,
    activityTitle: inv.activity.title,
    cellName: inv.activity.cell?.name,
    venue: inv.activity.venue,
    startAt: inv.activity.startAt.toISOString(),
    pointsWeight: inv.activity.pointsWeight,
    alumniId: inv.alumniId,
    sentBy: inv.sentBy,
    expectedRole: inv.expectedRole,
    responseDeadline: inv.responseDeadline.toISOString().split("T")[0],
    responseNote: inv.responseNote,
    sentViaEmail: inv.sentViaEmail,
    sentViaWhatsapp: inv.sentViaWhatsapp,
    status: inv.status,
    sentAt: inv.sentAt.toISOString(),
    respondedAt: inv.respondedAt ? inv.respondedAt.toISOString() : null,
  }));
}

// ─── 5. Record Alumni RSVP (Accept or Decline) ────────────────────────────────
export async function rsvpInvitation(
  invitationId: number,
  payload: RsvpInvitationInput,
  requestingAlumniId?: number | null
) {
  const invitation = await prisma.invitation.findUnique({
    where: { invitationId },
  });

  if (!invitation) {
    throw new Error("Invitation not found.");
  }

  if (requestingAlumniId !== undefined) {
    assertInvitationOwnership(invitation.alumniId, requestingAlumniId);
  }

  return prisma.invitation.update({
    where: { invitationId },
    data: {
      status: payload.status,
      responseNote: payload.responseNote || null,
      respondedAt: new Date(),
    },
  });
}

// ─── 6. Send RSVP Reminder for Pending Invitation ─────────────────────────────
export async function sendInvitationReminder(
  invitationId: number,
  clientOrigin = process.env.CLIENT_URL || "http://localhost:5173"
) {
  const invitation = await prisma.invitation.findUnique({
    where: { invitationId },
    include: {
      activity: {
        include: {
          cell: { select: { name: true } },
        },
      },
      alumni: {
        include: {
          user: {
            select: {
              userId: true,
              fullName: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!invitation) {
    throw new Error("Invitation not found.");
  }

  assertActivityAllowsInvitations(invitation.activity.status, "send RSVP reminders");

  if (invitation.status !== "SENT") {
    throw new Error("Reminders can only be sent for invitations awaiting response.");
  }

  await prisma.notification.create({
    data: {
      userId: invitation.alumni.user.userId,
      title: `RSVP Reminder: ${invitation.activity.title}`,
      message: `Friendly reminder to respond to your ${invitation.expectedRole} invitation before ${invitation.responseDeadline.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}.`,
      type: "INFO",
      link: "/alumni/invitations",
    },
  });

  await EmailService.sendEventReminderEmail({
    toEmail: invitation.alumni.user.email,
    toName: invitation.alumni.user.fullName,
    activityTitle: invitation.activity.title,
    cellName: invitation.activity.cell?.name,
    startAt: invitation.activity.startAt,
    venue: invitation.activity.venue,
    expectedRole: invitation.expectedRole,
    responseDeadline: invitation.responseDeadline,
    portalLink: `${clientOrigin}/alumni/invitations`,
  });

  return {
    invitationId: invitation.invitationId,
    alumniName: invitation.alumni.user.fullName,
    remindedAt: new Date().toISOString(),
  };
}
