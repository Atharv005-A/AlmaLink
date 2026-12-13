import { describe, it, expect } from "vitest";
import { VerificationStatus } from "../shared/src/enums/verification-status.enum.js";
import { UserStatus } from "../shared/src/enums/user-status.enum.js";
import { Role } from "../shared/src/enums/roles.enum.js";
import { alumniResubmitSchema } from "../shared/src/schemas/auth.schema.js";
import { validateResubmissionEligibility } from "../server/src/utils/alumni-resubmission.js";

function formatReferenceId(id: number): string {
  return `AL-${String(id).padStart(4, "0")}`;
}

function getInitials(name?: string): string {
  if (!name) return "AL";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const cleanParts = parts.filter(
    (p) =>
      !["dr.", "dr", "prof.", "prof", "mr.", "mr", "ms.", "ms", "mrs.", "mrs"].includes(
        p.toLowerCase()
      )
  );
  if (cleanParts.length >= 2) {
    return (cleanParts[0][0] + cleanParts[cleanParts.length - 1][0]).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

describe("Verification Queue & Identity Formats (Module 2)", () => {
  it("should contain all mandatory verification status enum values", () => {
    expect(VerificationStatus.PENDING).toBe("PENDING");
    expect(VerificationStatus.CHANGES_REQUESTED).toBe("CHANGES_REQUESTED");
    expect(VerificationStatus.VERIFIED).toBe("VERIFIED");
    expect(VerificationStatus.REJECTED).toBe("REJECTED");
  });

  it("should contain user status values for active and archived accounts", () => {
    expect(UserStatus.ACTIVE).toBe("ACTIVE");
    expect(UserStatus.ARCHIVED).toBe("ARCHIVED");
  });

  it("should format reference IDs with AL- prefix and 4 zero-padded digits", () => {
    expect(formatReferenceId(1)).toBe("AL-0001");
    expect(formatReferenceId(42)).toBe("AL-0042");
    expect(formatReferenceId(256)).toBe("AL-0256");
    expect(formatReferenceId(1024)).toBe("AL-1024");
  });

  describe("Dynamic Initials Helper", () => {
    it("should compute correct initials ignoring academic titles", () => {
      expect(getInitials("Dr. Anjali Joshi")).toBe("AJ");
      expect(getInitials("Prof. Ramesh Kulkarni")).toBe("RK");
    });

    it("should compute initials for standard student and alumni names", () => {
      expect(getInitials("Prithviraj Pratap Patil")).toBe("PP");
      expect(getInitials("Aarav Deshmukh")).toBe("AD");
      expect(getInitials("Neha Kulkarni")).toBe("NK");
    });

    it("should fallback cleanly for single names or missing names", () => {
      expect(getInitials("Prithvi")).toBe("PR");
      expect(getInitials("")).toBe("AL");
      expect(getInitials(undefined)).toBe("AL");
    });
  });

  describe("Changes Requested Resubmission Schema & Guard", () => {
    it("validates resubmitted alumni details and normalizes enrollment number", () => {
      const valid = alumniResubmitSchema.safeParse({
        fullName: "Prithviraj Patil",
        phone: "9876543210",
        program: "MCA",
        graduationYear: 2023,
        enrollmentNo: " imcc2023mca014 ",
        note: "Updated my graduation year to 2023.",
      });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.enrollmentNo).toBe("IMCC2023MCA014");
      }

      const invalid = alumniResubmitSchema.safeParse({
        fullName: "P",
        phone: "12345",
        program: "MCA",
        graduationYear: 2099,
        enrollmentNo: "12",
      });
      expect(invalid.success).toBe(false);
    });

    it("enforces role, CHANGES_REQUESTED status, and enrollment uniqueness before resubmission", () => {
      expect(validateResubmissionEligibility(null)).toEqual({
        ok: false,
        statusCode: 404,
        message: "Alumni registration record not found.",
      });

      expect(
        validateResubmissionEligibility({
          roleName: Role.COLLEGE_ADMIN,
          verificationStatus: "CHANGES_REQUESTED",
          hasEnrollmentConflict: false,
        })
      ).toEqual({
        ok: false,
        statusCode: 403,
        message: "Only alumni accounts may resubmit a registration application.",
      });

      expect(
        validateResubmissionEligibility({
          roleName: Role.ALUMNI,
          verificationStatus: "PENDING",
          hasEnrollmentConflict: false,
        })
      ).toEqual({
        ok: false,
        statusCode: 400,
        message: "Only registrations marked for requested changes can be updated and resubmitted.",
      });

      expect(
        validateResubmissionEligibility({
          roleName: Role.ALUMNI,
          verificationStatus: "CHANGES_REQUESTED",
          hasEnrollmentConflict: true,
        })
      ).toEqual({
        ok: false,
        statusCode: 409,
        message: "Another alumni registration already uses this enrollment number.",
      });

      expect(
        validateResubmissionEligibility({
          roleName: Role.ALUMNI,
          verificationStatus: "CHANGES_REQUESTED",
          hasEnrollmentConflict: false,
        })
      ).toEqual({ ok: true });
    });
  });
});
