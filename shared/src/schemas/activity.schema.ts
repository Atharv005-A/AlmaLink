import { z } from "zod";

const activityFieldsObject = z.object({
  cellId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  title: z.string().min(3).max(150).trim(),
  description: z.string().min(10).max(2000).trim(),
  requiredExpertise: z
    .array(z.string().min(1).max(50))
    .min(1, "At least one expertise tag is required"),
  startAt: z.string().datetime("Please provide a valid ISO start date and time"),
  endAt: z.string().datetime("Please provide a valid ISO end date and time"),
  venue: z.string().min(2).max(200).trim(),
  meetingLink: z.string().trim().url("Must be a valid URL").optional().or(z.literal("")),
  pointsWeight: z.number().int().min(1).max(100).default(10),
});

export const createActivitySchema = activityFieldsObject.refine(
  (data) => new Date(data.endAt) > new Date(data.startAt),
  {
    message: "End date and time must be after start date and time",
    path: ["endAt"],
  }
);

export const updateActivitySchema = activityFieldsObject
  .omit({ cellId: true })
  .partial()
  .refine(
    (data) => {
      if (data.startAt && data.endAt) {
        return new Date(data.endAt) > new Date(data.startAt);
      }
      return true;
    },
    {
      message: "End date and time must be after start date and time",
      path: ["endAt"],
    }
  );

export const bulkDispatchInvitationsSchema = z.object({
  activityId: z.number().int().positive(),
  alumniIds: z.array(z.number().int().positive()).min(1, "Select at least one alumnus"),
  expectedRole: z.string().min(2).max(100).trim(),
  responseDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format must be YYYY-MM-DD"),
  customMessage: z.string().max(1000).trim().optional(),
  sendEmail: z.boolean().default(true),
  sendWhatsapp: z.boolean().default(true),
});

export const rsvpInvitationSchema = z.object({
  status: z.enum(["ACCEPTED", "DECLINED"]),
  responseNote: z.string().max(500).trim().optional(),
});

export const recordParticipationSchema = z.object({
  activityId: z.number().int().positive(),
  alumniId: z.number().int().positive(),
  invitationId: z.number().int().positive().optional(),
  role: z.string().min(2).max(100).trim(),
  contributionType: z.string().max(100).trim().optional(),
  attended: z.boolean(),
  pointsAwarded: z.number().int().min(0).max(100),
  evidenceUrl: z.string().url().optional().or(z.literal("")),
  completionStatus: z.string().max(50).optional(),
});

export const createAwardNominationSchema = z.object({
  academicYear: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Academic year must be formatted as YYYY-YY (e.g. 2026-27)"),
  cellId: z.number().int().positive(),
  alumniId: z.number().int().positive(),
  justification: z
    .string()
    .min(20, "Justification must be at least 20 characters")
    .max(2000)
    .trim(),
});

export const castAwardVoteSchema = z.object({
  nominationId: z.number().int().positive(),
  academicYear: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Academic year must be formatted as YYYY-YY (e.g. 2026-27)"),
});

export const updateScoringPolicySchema = z.object({
  activityType: z.string().min(2).max(100).trim(),
  defaultPoints: z.number().int().min(1).max(100),
  description: z.string().max(500).trim().optional(),
});

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const academicYearField = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "Academic year must be formatted as YYYY-YY (e.g. 2026-27)");

export const openNominationWindowSchema = z
  .object({
    academicYear: academicYearField,
    nominationStartAt: z.string().regex(isoDateRegex, "Start date must be YYYY-MM-DD"),
    nominationEndAt: z.string().regex(isoDateRegex, "End date must be YYYY-MM-DD"),
    message: z.string().max(1000).trim().optional(),
  })
  .refine((data) => data.nominationEndAt >= data.nominationStartAt, {
    message: "Nomination end date must be on or after the start date.",
    path: ["nominationEndAt"],
  });

export const extendNominationWindowSchema = z.object({
  academicYear: academicYearField,
  nominationEndAt: z.string().regex(isoDateRegex, "New end date must be YYYY-MM-DD"),
  message: z.string().max(1000).trim().optional(),
});

export const closeNominationWindowSchema = z.object({
  academicYear: academicYearField,
  message: z.string().max(1000).trim().optional(),
});

export const openVotingWindowSchema = z
  .object({
    academicYear: academicYearField,
    votingStartAt: z.string().regex(isoDateRegex, "Voting start date must be YYYY-MM-DD"),
    votingEndAt: z.string().regex(isoDateRegex, "Voting end date must be YYYY-MM-DD"),
    shortlistNominationIds: z
      .array(z.number().int().positive())
      .max(5, "Shortlist cannot exceed 5 nominees.")
      .optional(),
    message: z.string().max(1000).trim().optional(),
  })
  .refine((data) => data.votingEndAt >= data.votingStartAt, {
    message: "Voting end date must be on or after the voting start date.",
    path: ["votingEndAt"],
  });

export const extendVotingWindowSchema = z.object({
  academicYear: academicYearField,
  votingEndAt: z.string().regex(isoDateRegex, "New voting end date must be YYYY-MM-DD"),
  message: z.string().max(1000).trim().optional(),
});

export const closeVotingWindowSchema = z.object({
  academicYear: academicYearField,
  message: z.string().max(1000).trim().optional(),
});

export const announceAwardResultSchema = z.object({
  academicYear: academicYearField,
  winnerNominationId: z.number().int().positive().optional(),
  message: z.string().max(1000).trim().optional(),
});

export const updateDualSignOffThresholdSchema = z.object({
  thresholdPoints: z.number().int().min(1).max(100),
});

export const reviewParticipationSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().max(500).trim().optional(),
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
export type BulkDispatchInvitationsInput = z.infer<typeof bulkDispatchInvitationsSchema>;
export type RsvpInvitationInput = z.infer<typeof rsvpInvitationSchema>;
export type RecordParticipationInput = z.infer<typeof recordParticipationSchema>;
export type CreateAwardNominationInput = z.infer<typeof createAwardNominationSchema>;
export type CastAwardVoteInput = z.infer<typeof castAwardVoteSchema>;
export type UpdateScoringPolicyInput = z.infer<typeof updateScoringPolicySchema>;
export type UpdateDualSignOffThresholdInput = z.infer<typeof updateDualSignOffThresholdSchema>;
export type ReviewParticipationInput = z.infer<typeof reviewParticipationSchema>;
export type OpenNominationWindowInput = z.infer<typeof openNominationWindowSchema>;
export type ExtendNominationWindowInput = z.infer<typeof extendNominationWindowSchema>;
export type CloseNominationWindowInput = z.infer<typeof closeNominationWindowSchema>;
export type OpenVotingWindowInput = z.infer<typeof openVotingWindowSchema>;
export type ExtendVotingWindowInput = z.infer<typeof extendVotingWindowSchema>;
export type CloseVotingWindowInput = z.infer<typeof closeVotingWindowSchema>;
export type AnnounceAwardResultInput = z.infer<typeof announceAwardResultSchema>;
