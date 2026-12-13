import { afterEach, describe, expect, it } from "vitest";
import { Role } from "@almalink/shared";
import { AuthService, getJwtSecret } from "../server/src/services/auth.service.js";

describe("AuthService JWT_SECRET Enforcement (Module 1)", () => {
  const originalSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  it("throws explicitly when JWT_SECRET is missing or whitespace-only", () => {
    delete process.env.JWT_SECRET;
    expect(() => getJwtSecret()).toThrow(/JWT_SECRET environment variable is required/);

    process.env.JWT_SECRET = "   ";
    expect(() =>
      AuthService.generateToken({
        userId: 1,
        email: "admin@imcc.mespune.in",
        role: Role.COLLEGE_ADMIN,
      })
    ).toThrow(/JWT_SECRET/);
    expect(() => AuthService.verifyToken("any.token.value")).toThrow(/JWT_SECRET/);
    expect(() => AuthService.generateTemporaryToken({ userId: 1 })).toThrow(/JWT_SECRET/);
  });

  it("signs and verifies JWTs when JWT_SECRET is configured and rejects tampered tokens", () => {
    process.env.JWT_SECRET = "test_explicit_jwt_secret_for_vitest";

    const token = AuthService.generateToken({
      userId: 7,
      email: "coord@imcc.mespune.in",
      role: Role.CELL_COORDINATOR,
      cellId: 2,
    });

    const decoded = AuthService.verifyToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.userId).toBe(7);
    expect(decoded?.role).toBe(Role.CELL_COORDINATOR);
    expect(AuthService.verifyToken("invalid.jwt.token")).toBeNull();
  });
});
