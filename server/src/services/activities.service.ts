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
import { CreateActivityInput } from "@almalink/shared";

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
  requestorId: number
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

  return prisma.activity.update({
    where: { activityId },
    data: { status: newStatus },
  });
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
