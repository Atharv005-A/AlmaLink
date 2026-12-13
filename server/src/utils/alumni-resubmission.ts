import { Role } from "@almalink/shared";

export interface ResubmissionCandidate {
  roleName: string;
  verificationStatus: string;
  hasEnrollmentConflict: boolean;
}

export type ResubmissionGuardResult =
  { ok: true } | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

/**
 * Validates that an authenticated alumnus is eligible to resubmit registration details.
 */
export function validateResubmissionEligibility(
  candidate: ResubmissionCandidate | null
): ResubmissionGuardResult {
  if (!candidate) {
    return { ok: false, statusCode: 404, message: "Alumni registration record not found." };
  }
  if (candidate.roleName !== Role.ALUMNI) {
    return {
      ok: false,
      statusCode: 403,
      message: "Only alumni accounts may resubmit a registration application.",
    };
  }
  if (candidate.verificationStatus !== "CHANGES_REQUESTED") {
    return {
      ok: false,
      statusCode: 400,
      message: "Only registrations marked for requested changes can be updated and resubmitted.",
    };
  }
  if (candidate.hasEnrollmentConflict) {
    return {
      ok: false,
      statusCode: 409,
      message: "Another alumni registration already uses this enrollment number.",
    };
  }
  return { ok: true };
}
