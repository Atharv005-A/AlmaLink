import { describe, it, expect } from "vitest";
import {
  evaluateParticipationVerification,
  DEFAULT_DUAL_SIGN_OFF_THRESHOLD,
} from "../server/src/utils/participation-verification.js";
import {
  reviewParticipationSchema,
  updateDualSignOffThresholdSchema,
} from "../shared/src/schemas/activity.schema.js";

describe("Dual Sign-Off Participation Verification", () => {
  it("immediately verifies attended entries at or below the dual sign-off threshold", () => {
    const fixedNow = new Date("2026-12-13T10:00:00.000Z");
    const result = evaluateParticipationVerification({
      attended: true,
      pointsAwarded: DEFAULT_DUAL_SIGN_OFF_THRESHOLD,
      dualSignOffThreshold: DEFAULT_DUAL_SIGN_OFF_THRESHOLD,
      verifierId: 7,
      now: fixedNow,
    });

    expect(result.requiresApproval).toBe(false);
    expect(result.completionStatus).toBe("COMPLETED");
    expect(result.pointsAwarded).toBe(25);
    expect(result.verifiedById).toBe(7);
    expect(result.verifiedAt).toEqual(fixedNow);
  });

  it("queues Admin dual sign-off when attended points exceed the configured threshold", () => {
    const result = evaluateParticipationVerification({
      attended: true,
      pointsAwarded: 40,
      dualSignOffThreshold: 25,
      verifierId: 7,
    });

    expect(result.requiresApproval).toBe(true);
    expect(result.completionStatus).toBe("PENDING_APPROVAL");
    expect(result.pointsAwarded).toBe(40);
    expect(result.verifiedById).toBeNull();
    expect(result.verifiedAt).toBeNull();
  });

  it("credits zero points and skips approval queue when alumnus did not attend", () => {
    const fixedNow = new Date("2026-12-13T10:00:00.000Z");
    const result = evaluateParticipationVerification({
      attended: false,
      pointsAwarded: 60,
      dualSignOffThreshold: 25,
      verifierId: 7,
      now: fixedNow,
    });

    expect(result.requiresApproval).toBe(false);
    expect(result.completionStatus).toBe("ABSENT");
    expect(result.pointsAwarded).toBe(0);
    expect(result.verifiedById).toBe(7);
    expect(result.verifiedAt).toEqual(fixedNow);
  });

  it("validates dual sign-off threshold and participation review schemas", () => {
    expect(updateDualSignOffThresholdSchema.safeParse({ thresholdPoints: 25 }).success).toBe(true);
    expect(updateDualSignOffThresholdSchema.safeParse({ thresholdPoints: 0 }).success).toBe(false);
    expect(updateDualSignOffThresholdSchema.safeParse({ thresholdPoints: 101 }).success).toBe(
      false
    );

    expect(reviewParticipationSchema.safeParse({ decision: "APPROVE" }).success).toBe(true);
    expect(
      reviewParticipationSchema.safeParse({
        decision: "REJECT",
        reason: "Missing supporting evidence",
      }).success
    ).toBe(true);
    expect(reviewParticipationSchema.safeParse({ decision: "PENDING" }).success).toBe(false);
  });
});
