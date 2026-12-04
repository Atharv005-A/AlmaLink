export const AUTH_TOKEN_KEY = "almalink_token";
export const AUTH_USER_KEY = "almalink_user";
export const REMEMBERED_EMAIL_KEY = "almalink_remembered_email";

export interface StoredUserSession {
  userId?: number;
  email?: string;
  fullName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role?: string;
  cellId?: number | null;
  cellName?: string | null;
  alumniId?: number | null;
  program?: string | null;
  graduationYear?: number | null;
  alumniVerificationStatus?: string | null;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredUser<T = StoredUserSession>(): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(AUTH_USER_KEY) || localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function getRememberedEmail(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REMEMBERED_EMAIL_KEY);
}

/**
 * Persists authenticated session respecting "Remember me":
 * - rememberMe=true  -> token stays in localStorage (survives browser restart) + remembers email
 * - rememberMe=false -> token lives only in sessionStorage (cleared when browser/tab closes)
 */
export function saveAuthSession(token: string, user: StoredUserSession, rememberMe: boolean): void {
  if (typeof window === "undefined") return;
  const serializedUser = JSON.stringify(user);

  if (rememberMe) {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_USER_KEY);
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, serializedUser);
    if (user.email) {
      localStorage.setItem(REMEMBERED_EMAIL_KEY, user.email);
    }
  } else {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    sessionStorage.setItem(AUTH_USER_KEY, serializedUser);
    // Keep non-secret user display metadata available for read-only role/name checks during the open session
    localStorage.setItem(AUTH_USER_KEY, serializedUser);
  }
}

export function updateStoredUser(updater: (current: StoredUserSession) => StoredUserSession): void {
  if (typeof window === "undefined") return;
  const current = getStoredUser();
  if (!current) return;
  const next = JSON.stringify(updater(current));
  if (sessionStorage.getItem(AUTH_USER_KEY) !== null) {
    sessionStorage.setItem(AUTH_USER_KEY, next);
  }
  if (localStorage.getItem(AUTH_USER_KEY) !== null) {
    localStorage.setItem(AUTH_USER_KEY, next);
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  sessionStorage.removeItem(AUTH_USER_KEY);
}
