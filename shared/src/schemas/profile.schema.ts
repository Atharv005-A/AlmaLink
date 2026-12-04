import { z } from "zod";
import { indianPhoneRegex } from "./auth.schema.js";

const baseProfileFields = {
  organization: z.string().max(150).trim().optional(),
  designation: z.string().max(100).trim().optional(),
  industry: z.string().max(100).trim().optional(),
  linkedinUrl: z
    .string()
    .url("Please provide a valid LinkedIn URL")
    .regex(/linkedin\.com/, "URL must be a LinkedIn profile link")
    .optional()
    .or(z.literal("")),
  experienceYears: z.number().int().min(0).max(60).optional(),
  skills: z.array(z.string().min(1).max(50)).default([]),
  expertise: z.array(z.string().min(1).max(50)).default([]),
  preferredActivities: z.array(z.string().min(1).max(100)).default([]),
  preferredFormat: z.enum(["Online", "In-Person", "Hybrid"]).optional(),
  availability: z.string().max(100).trim().optional(),
  areaOfInterest: z.string().max(500).trim().optional(),
  willingToParticipate: z.boolean().default(true),
};

export const profileCompletionSchema = z.object(baseProfileFields);

export const adminAlumniUpdateSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Full name must be at least 2 characters")
      .max(100)
      .trim()
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(indianPhoneRegex, "Enter a valid 10-digit Indian mobile number (starts with 6-9)")
      .optional(),
    program: z.string().min(2, "Program must be at least 2 characters").max(50).trim().optional(),
    graduationYear: z.coerce
      .number()
      .int()
      .min(1980, "Graduation year must be 1980 or later")
      .max(new Date().getFullYear(), "Graduation year cannot be in the future")
      .optional(),
    organization: baseProfileFields.organization,
    designation: baseProfileFields.designation,
    industry: baseProfileFields.industry,
    linkedinUrl: baseProfileFields.linkedinUrl,
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    skills: z.array(z.string().min(1).max(50)).optional(),
    expertise: z.array(z.string().min(1).max(50)).optional(),
    preferredActivities: z.array(z.string().min(1).max(100)).optional(),
    preferredFormat: baseProfileFields.preferredFormat,
    availability: baseProfileFields.availability,
    areaOfInterest: baseProfileFields.areaOfInterest,
    willingToParticipate: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field must be provided",
  });

export const adminAlumniStatusSchema = z.object({
  status: z.enum(["ACTIVE", "ARCHIVED"]),
  reason: z.string().max(500).trim().optional(),
});

export const adminAdjustPointsSchema = z.object({
  participationId: z.coerce.number().int().positive("Select a valid participation record"),
  newPoints: z.coerce
    .number()
    .int()
    .min(0, "Points cannot be negative")
    .max(1000, "Points cannot exceed 1000 per record"),
  reason: z.string().trim().min(5, "Adjustment reason is required (minimum 5 characters)").max(500),
});

export const verificationReviewSchema = z.object({
  alumniId: z.number().int().positive(),
  status: z.enum(["VERIFIED", "REJECTED"]),
  verificationNote: z.string().max(500).trim().optional(),
});

export type ProfileCompletionInput = z.infer<typeof profileCompletionSchema>;
export type AdminAlumniUpdateInput = z.infer<typeof adminAlumniUpdateSchema>;
export type AdminAlumniStatusInput = z.infer<typeof adminAlumniStatusSchema>;
export type AdminAdjustPointsInput = z.infer<typeof adminAdjustPointsSchema>;
export type VerificationReviewInput = z.infer<typeof verificationReviewSchema>;
