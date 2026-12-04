import { apiClient } from "./client";
import { clearAuthSession, getAuthToken, getStoredUser } from "@/lib/auth-storage";
import {
  LoginInput,
  AlumniRegisterInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  StaffOnboardingInput,
  UserSession,
  Role,
  UserStatus,
} from "@almalink/shared";

interface AuthResponse {
  status: string;
  message: string;
  data: {
    user: UserSession;
    token: string;
    alumniVerificationStatus?: string | null;
  };
}

// ─── Authentic MES IMCC Pune Demo Accounts (Offline / Preview Fallback) ──────
const DEMO_ACCOUNTS: Record<
  string,
  { user: UserSession; token: string; alumniVerificationStatus?: string | null }
> = {
  "admin@imcc.mespune.in": {
    user: {
      userId: 1,
      email: "admin@imcc.mespune.in",
      fullName: "Dr. Anjali Joshi",
      role: Role.COLLEGE_ADMIN,
      status: UserStatus.ACTIVE,
    },
    token: "demo-jwt-token-admin",
  },
  "meera.tech@imcc.mespune.in": {
    user: {
      userId: 2,
      email: "meera.tech@imcc.mespune.in",
      fullName: "Prof. Meera Kulkarni",
      role: Role.CELL_COORDINATOR,
      cellId: 1,
      status: UserStatus.ACTIVE,
    },
    token: "demo-jwt-token-meera",
  },
  "rajesh.place@imcc.mespune.in": {
    user: {
      userId: 3,
      email: "rajesh.place@imcc.mespune.in",
      fullName: "Prof. Rajesh Patil",
      role: Role.CELL_COORDINATOR,
      cellId: 2,
      status: UserStatus.ACTIVE,
    },
    token: "demo-jwt-token-rajesh",
  },
  "aarav.deshmukh@persistent.com": {
    user: {
      userId: 4,
      email: "aarav.deshmukh@persistent.com",
      fullName: "Aarav Deshmukh",
      role: Role.ALUMNI,
      status: UserStatus.ACTIVE,
    },
    token: "demo-jwt-token-aarav",
    alumniVerificationStatus: "VERIFIED",
  },
  "rohan.shinde@infosys.com": {
    user: {
      userId: 5,
      email: "rohan.shinde@infosys.com",
      fullName: "Rohan Shinde",
      role: Role.ALUMNI,
      status: UserStatus.ACTIVE,
    },
    token: "demo-jwt-token-rohan",
    alumniVerificationStatus: "PENDING",
  },
};

export const authApi = {
  registerAlumni: async (
    data: AlumniRegisterInput
  ): Promise<{
    referenceId: string;
    fullName: string;
    email: string;
    program: string;
    graduationYear: number;
    submittedAt: string;
  }> => {
    const res = await apiClient.post<{
      status: string;
      message: string;
      data: {
        referenceId: string;
        fullName: string;
        email: string;
        program: string;
        graduationYear: number;
        submittedAt: string;
      };
    }>("/auth/register", data);
    return res.data.data;
  },

  checkRegistrationStatus: async (params: {
    referenceId?: string;
    email?: string;
  }): Promise<{
    referenceId: string;
    fullName: string;
    email: string;
    program: string;
    graduationYear: number;
    verificationStatus: string;
    verificationNote?: string | null;
    isVerified: boolean;
  }> => {
    const res = await apiClient.get<{
      status: string;
      data: {
        referenceId: string;
        fullName: string;
        email: string;
        program: string;
        graduationYear: number;
        verificationStatus: string;
        verificationNote?: string | null;
        isVerified: boolean;
      };
    }>("/auth/registration-status", { params });
    return res.data.data;
  },

  login: async (credentials: LoginInput): Promise<AuthResponse["data"]> => {
    try {
      const res = await apiClient.post<AuthResponse>("/auth/login", credentials);
      return res.data.data;
    } catch (err: unknown) {
      // Offline fallback ONLY when backend server is unreachable (never bypass real 401/403 auth errors)
      const apiErr = err as Error & { status?: number; isNetworkError?: boolean };
      const isServerUnreachable =
        apiErr.isNetworkError || (apiErr.status !== undefined && apiErr.status >= 502);
      const email = credentials.email.toLowerCase().trim();
      const demo = DEMO_ACCOUNTS[email];
      if (isServerUnreachable && demo) {
        return demo;
      }
      throw err;
    }
  },

  getActiveSession: async (): Promise<{
    user: UserSession;
    alumniVerificationStatus: string | null;
  }> => {
    const token = getAuthToken();
    const stored = getStoredUser<UserSession & { alumniVerificationStatus?: string | null }>();

    if (token?.startsWith("demo-jwt-token-") && stored) {
      return {
        user: stored,
        alumniVerificationStatus: stored.alumniVerificationStatus ?? null,
      };
    }

    try {
      const res = await apiClient.get<{
        status: string;
        data: {
          user: UserSession;
          alumniProfile?: { verificationStatus?: string | null } | null;
        };
      }>("/auth/me");
      return {
        user: res.data.data.user,
        alumniVerificationStatus:
          res.data.data.alumniProfile?.verificationStatus ??
          stored?.alumniVerificationStatus ??
          null,
      };
    } catch (err: unknown) {
      const apiErr = err as Error & { status?: number; isNetworkError?: boolean };
      const isServerUnreachable =
        apiErr.isNetworkError || (apiErr.status !== undefined && apiErr.status >= 502);
      if (isServerUnreachable && token && stored) {
        return {
          user: stored,
          alumniVerificationStatus: stored.alumniVerificationStatus ?? null,
        };
      }
      throw err;
    }
  },

  getCurrentUser: async (): Promise<UserSession> => {
    const { user } = await authApi.getActiveSession();
    return user;
  },

  logout: async (): Promise<void> => {
    clearAuthSession();
    try {
      await apiClient.post("/auth/logout");
    } catch {}
  },

  forgotPassword: async (data: ForgotPasswordInput): Promise<string> => {
    const res = await apiClient.post<{ message: string }>("/auth/forgot-password", data);
    return res.data.message;
  },

  resetPassword: async (data: ResetPasswordInput): Promise<string> => {
    const res = await apiClient.post<{ message: string }>("/auth/reset-password", data);
    return res.data.message;
  },

  completeStaffOnboarding: async (data: StaffOnboardingInput): Promise<string> => {
    const res = await apiClient.post<{ message: string }>("/auth/onboarding/complete", data);
    return res.data.message;
  },

  verifyInvitation: async (
    token: string
  ): Promise<{
    fullName: string;
    email: string;
    role: string;
    assignedCell: string;
    cellCode: string;
    alreadyActivated?: boolean;
  }> => {
    const res = await apiClient.get<{
      status: string;
      data: {
        fullName: string;
        email: string;
        role: string;
        assignedCell: string;
        cellCode: string;
        alreadyActivated?: boolean;
      };
    }>(`/auth/invitation/${token}`);
    return res.data.data;
  },
};
