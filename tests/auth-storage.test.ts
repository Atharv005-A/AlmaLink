import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  REMEMBERED_EMAIL_KEY,
  clearAuthSession,
  getAuthToken,
  getRememberedEmail,
  getStoredUser,
  saveAuthSession,
  updateStoredUser,
} from "../client/src/lib/auth-storage.js";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("Client Auth Storage & Remember Me Persistence", () => {
  let localStore: Storage;
  let sessionStore: Storage;

  beforeEach(() => {
    localStore = createMemoryStorage();
    sessionStore = createMemoryStorage();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", localStore);
    vi.stubGlobal("sessionStorage", sessionStore);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("persists token and remembered email in localStorage when rememberMe is true", () => {
    saveAuthSession(
      "jwt-remembered-123",
      {
        userId: 1,
        email: "admin@imcc.mespune.in",
        fullName: "Dr. Anjali Joshi",
        role: "COLLEGE_ADMIN",
      },
      true
    );

    expect(localStore.getItem(AUTH_TOKEN_KEY)).toBe("jwt-remembered-123");
    expect(sessionStore.getItem(AUTH_TOKEN_KEY)).toBeNull();
    expect(getAuthToken()).toBe("jwt-remembered-123");
    expect(getRememberedEmail()).toBe("admin@imcc.mespune.in");
    expect(getStoredUser()?.email).toBe("admin@imcc.mespune.in");
  });

  it("keeps token strictly in sessionStorage and clears remembered email when rememberMe is false", () => {
    localStore.setItem(REMEMBERED_EMAIL_KEY, "old@imcc.mespune.in");

    saveAuthSession(
      "jwt-session-only-456",
      { userId: 2, email: "aarav@alumni.in", fullName: "Aarav Deshmukh", role: "ALUMNI" },
      false
    );

    expect(sessionStore.getItem(AUTH_TOKEN_KEY)).toBe("jwt-session-only-456");
    expect(localStore.getItem(AUTH_TOKEN_KEY)).toBeNull();
    expect(getAuthToken()).toBe("jwt-session-only-456");
    expect(getRememberedEmail()).toBeNull();
    expect(getStoredUser()?.fullName).toBe("Aarav Deshmukh");
  });

  it("does not report an active token after sessionStorage resets on browser close when rememberMe is false", () => {
    saveAuthSession(
      "jwt-session-only-456",
      { userId: 2, email: "aarav@alumni.in", fullName: "Aarav Deshmukh", role: "ALUMNI" },
      false
    );

    // Simulate browser closing and reopening (sessionStorage wiped, localStorage retained)
    sessionStore.clear();

    expect(getAuthToken()).toBeNull();
    clearAuthSession();
    expect(localStore.getItem(AUTH_USER_KEY)).toBeNull();
  });

  it("updates stored user metadata across active storages without changing token persistence", () => {
    saveAuthSession(
      "jwt-session-only-456",
      { userId: 2, email: "aarav@alumni.in", fullName: "Aarav Deshmukh", role: "ALUMNI" },
      false
    );

    updateStoredUser((current) => ({
      ...current,
      fullName: "Aarav S. Deshmukh",
      alumniVerificationStatus: "VERIFIED",
    }));

    expect(getStoredUser()?.fullName).toBe("Aarav S. Deshmukh");
    expect(getStoredUser()?.alumniVerificationStatus).toBe("VERIFIED");
    expect(JSON.parse(sessionStore.getItem(AUTH_USER_KEY) || "{}").fullName).toBe(
      "Aarav S. Deshmukh"
    );
    expect(JSON.parse(localStore.getItem(AUTH_USER_KEY) || "{}").fullName).toBe(
      "Aarav S. Deshmukh"
    );
  });

  it("clears token and user on logout while preserving remembered email", () => {
    saveAuthSession(
      "jwt-remembered-123",
      {
        userId: 1,
        email: "admin@imcc.mespune.in",
        fullName: "Dr. Anjali Joshi",
        role: "COLLEGE_ADMIN",
      },
      true
    );

    clearAuthSession();

    expect(getAuthToken()).toBeNull();
    expect(getStoredUser()).toBeNull();
    expect(getRememberedEmail()).toBe("admin@imcc.mespune.in");
  });
});
