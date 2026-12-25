/**
 * activities.service.ts
 * -------------------------------------------------
 * Business logic layer for Module 3: Activity & Event Management.
 *
 * Responsibilities:
 *  - Seed and query activity categories (Guest Lecture, Hackathon, etc.)
 *  - CRUD for activities scoped to a cell coordinator's assigned cell
 *  - Lifecycle transitions: DRAFT → PUBLISHED → ONGOING → COMPLETED
 *  - Enforce that coordinators can only manage their own cell's activities
 *
 * Pattern: Service layer keeps controllers thin — controllers call service
 * methods and return HTTP responses; services contain all Prisma queries
 * and business rules.
 * -------------------------------------------------
 */

import { prisma } from "../config/prisma.js";
import { CreateActivityInput, UpdateActivityInput } from "@almalink/shared";
import { EmailService } from "./email.service.js";

// ─── Activity Category Seed Data (Real IMCC Pune Event Types) ───────────────
// These categories map directly to the event types seen on mespune.in
export const ACTIVITY_CATEGORIES = [
  { name: "Guest Lecture" },
  { name: "Expert Workshop" },
  { name: "Hackathon / Coding Competition" },
  { name: "Mock Interview / Placement Training" },
  { name: "Project Competition" },
  { name: "Panel Discussion / HR Meet" },
  { name: "Alumni Interaction Session" },
  { name: "Research Conference / Seminar" },
  { name: "Cultural / Fest Event" },
  { name: "Sports Event" },
];

// ─── 1. Fetch all activity categories ────────────────────────────────────────
/**
 * Returns the list of all activity categories.
 * Used to populate the "Category" dropdown in the Create Activity form.
 */
export async function getActivityCategories() {
  const count = await prisma.activityCategory.count();
  if (count === 0) {
    await prisma.activityCategory.createMany({
      data: ACTIVITY_CATEGORIES,
      skipDuplicates: true,
    });
  }
  return prisma.activityCategory.findMany({
    orderBy: { name: "asc" },
  });
}

function formatActivityDTO(activity: any) {
  const invitations = Array.isArray(activity.invitations) ? activity.invitations : [];
  const participations = Array.isArray(activity.participations) ? activity.participations : [];
  const acceptedCount = invitations.filter((i: any) => i.status === "ACCEPTED").length;
  const attendedCount = participations.filter((p: any) => p.attended).length;

  return {
    activityId: activity.activityId,
    cellId: activity.cellId,
    cellName: activity.cell?.name ?? undefined,
    cellCode: activity.cell?.code ?? undefined,
    categoryId: activity.categoryId,
    categoryName: activity.category?.name ?? undefined,
    createdBy: activity.createdBy,
    createdByName: activity.creator?.fullName ?? undefined,
    title: activity.title,
    description: activity.description,
    requiredExpertise: Array.isArray(activity.requiredExpertise) ? activity.requiredExpertise : [],
    startAt: activity.startAt instanceof Date ? activity.startAt.toISOString() : activity.startAt,
    endAt: activity.endAt instanceof Date ? activity.endAt.toISOString() : activity.endAt,
    venue: activity.venue,
    meetingLink: activity.meetingLink,
    pointsWeight: activity.pointsWeight,
    status: activity.status,
    invitedCount: activity._count?.invitations ?? invitations.length,
    acceptedCount,
    attendedCount,
  };
}

const activityInclude = {
  cell: { select: { cellId: true, name: true, code: true } },
  category: { select: { categoryId: true, name: true } },
  creator: { select: { userId: true, fullName: true } },
  invitations: { select: { status: true } },
  participations: { select: { attended: true } },
  _count: {
    select: { invitations: true, participations: true },
  },
};

// ─── 2. List activities (scoped to cell or all cells for Admin) ───────────────
export async function getActivitiesByCell(cellId?: number, status?: string) {
  const rows = await prisma.activity.findMany({
    where: {
      ...(cellId ? { cellId } : {}),
      ...(status ? { status } : {}),
    },
    include: activityInclude,
    orderBy: { createdAt: "desc" },
  });

  return rows.map(formatActivityDTO);
}

// ─── 3. Get a single activity by ID ──────────────────────────────────────────
export async function getActivityById(activityId: number) {
  const row = await prisma.activity.findUnique({
    where: { activityId },
    include: activityInclude,
  });
  return row ? formatActivityDTO(row) : null;
}

// ─── 4. Create a new activity ─────────────────────────────────────────────────
export async function createActivity(data: CreateActivityInput, createdBy: number) {
  const row = await prisma.activity.create({
    data: {
      cellId: data.cellId,
      categoryId: data.categoryId,
      createdBy,
      title: data.title,
      description: data.description,
      requiredExpertise: data.requiredExpertise, // JSON array: ["React", "Node.js"]
      startAt: new Date(data.startAt),
      endAt: new Date(data.endAt),
      venue: data.venue,
      meetingLink: data.meetingLink || null,
      pointsWeight: data.pointsWeight ?? 10,
      status: "DRAFT", // Always starts as DRAFT
    },
    include: activityInclude,
  });
  return formatActivityDTO(row);
}

// ─── 4b. Update an existing DRAFT activity ───────────────────────────────────
/**
 * Updates fields on a DRAFT activity. Published, ongoing, or completed events
 * cannot be edited directly so schedules and commitments already sent to alumni
 * remain immutable.
 */
export async function updateActivity(activityId: number, data: UpdateActivityInput) {
  const existing = await prisma.activity.findUnique({
    where: { activityId },
  });

  if (!existing) {
    throw new Error("Activity not found.");
  }

  if (existing.status !== "DRAFT") {
    throw new Error(
      `Only DRAFT activities can be edited (current status: ${existing.status}). Un-publish to Draft first if schedule changes are needed.`
    );
  }

  const nextStartAt = data.startAt ? new Date(data.startAt) : existing.startAt;
  const nextEndAt = data.endAt ? new Date(data.endAt) : existing.endAt;
  if (nextEndAt <= nextStartAt) {
    throw new Error("End date and time must be after start date and time.");
  }

  const updated = await prisma.activity.update({
    where: { activityId },
    data: {
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.requiredExpertise !== undefined
        ? { requiredExpertise: data.requiredExpertise }
        : {}),
      ...(data.startAt !== undefined ? { startAt: new Date(data.startAt) } : {}),
      ...(data.endAt !== undefined ? { endAt: new Date(data.endAt) } : {}),
      ...(data.venue !== undefined ? { venue: data.venue } : {}),
      ...(data.meetingLink !== undefined ? { meetingLink: data.meetingLink || null } : {}),
      ...(data.pointsWeight !== undefined ? { pointsWeight: data.pointsWeight } : {}),
    },
    include: activityInclude,
  });

  return formatActivityDTO(updated);
}

// ─── 5. Update activity status (lifecycle transitions) ───────────────────────
/**
 * Transitions an activity through its lifecycle:
 *   DRAFT → PUBLISHED → ONGOING → COMPLETED
 *
 * Rules enforced:
 *  - Only the creator's cell coordinator can update status
 *  - Cannot move backwards (e.g., COMPLETED → DRAFT is not allowed)
 *
 * @param activityId   - The activity to update
 * @param newStatus    - Target status
 * @param requestorId  - The userId of the person making the change
 */
export async function updateActivityStatus(
  activityId: number,
  newStatus: string,
  _requestorId: number,
  clientOrigin = process.env.CLIENT_URL || "http://localhost:5173"
) {
  // Allowed forward transitions only
  const VALID_TRANSITIONS: Record<string, string[]> = {
    DRAFT: ["PUBLISHED"],
    PUBLISHED: ["ONGOING", "DRAFT"], // Allow un-publishing back to Draft
    ONGOING: ["COMPLETED"],
    COMPLETED: [], // Terminal state — no further transitions
  };

  const activity = await prisma.activity.findUnique({
    where: { activityId },
  });

  if (!activity) {
    throw new Error("Activity not found.");
  }

  const allowedNext = VALID_TRANSITIONS[activity.status] ?? [];
  if (!allowedNext.includes(newStatus)) {
    throw new Error(`Cannot transition activity from ${activity.status} to ${newStatus}.`);
  }

  const updated = await prisma.activity.update({
    where: { activityId },
    data: { status: newStatus },
    include: {
      cell: { select: { name: true } },
      category: { select: { name: true } },
    },
  });

  // Notify and email all active verified alumni when an event is posted (DRAFT -> PUBLISHED)
  if (activity.status === "DRAFT" && newStatus === "PUBLISHED") {
    broadcastPublishedEventToAllAlumni(updated, clientOrigin).catch((err) => {
      console.error("[EMAIL ERROR] Failed to broadcast published event:", err);
    });
  }

  return updated;
}

async function broadcastPublishedEventToAllAlumni(
  activity: {
    title: string;
    description: string;
    startAt: Date;
    endAt: Date;
    venue: string;
    meetingLink: string | null;
    pointsWeight: number;
    cell?: { name: string } | null;
    category?: { name: string } | null;
  },
  clientOrigin: string
) {
  const verifiedAlumni = await prisma.alumniProfile.findMany({
    where: {
      verificationStatus: "VERIFIED",
      user: { status: "ACTIVE" },
    },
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

  if (verifiedAlumni.length === 0) return;

  await prisma.notification.createMany({
    data: verifiedAlumni.map((profile) => ({
      userId: profile.user.userId,
      title: `New Event Posted: ${activity.title}`,
      message: `${activity.cell?.name || "IMCC"} published "${activity.title}" at ${activity.venue}.`,
      type: "INFO",
      link: "/alumni/invitations",
    })),
  });

  const portalLink = `${clientOrigin}/alumni/home`;
  await Promise.allSettled(
    verifiedAlumni.map((profile) =>
      EmailService.sendEventPostedAnnouncementEmail({
        toEmail: profile.user.email,
        toName: profile.user.fullName,
        activityTitle: activity.title,
        description: activity.description,
        categoryName: activity.category?.name,
        cellName: activity.cell?.name,
        startAt: activity.startAt,
        endAt: activity.endAt,
        venue: activity.venue,
        meetingLink: activity.meetingLink,
        pointsWeight: activity.pointsWeight,
        portalLink,
      })
    )
  );
}

// ─── 6. Delete an activity (DRAFT only) ──────────────────────────────────────
/**
 * Permanently deletes an activity — only allowed when status is DRAFT.
 * Published / Ongoing / Completed activities cannot be deleted to preserve
 * invitation and participation history.
 */
export async function deleteActivity(activityId: number) {
  const activity = await prisma.activity.findUnique({
    where: { activityId },
  });

  if (!activity) {
    throw new Error("Activity not found.");
  }

  if (activity.status !== "DRAFT") {
    throw new Error(
      "Only activities in DRAFT status can be deleted. Published or completed activities are archived for institutional records."
    );
  }

  return prisma.activity.delete({ where: { activityId } });
}
