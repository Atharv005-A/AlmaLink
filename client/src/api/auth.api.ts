import { apiClient } from "./client";
import { clearAuthSession, getStoredUser } from "@/lib/auth-storage";
import {
  LoginInput,
  AlumniRegisterInput,
  AlumniResubmitInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  StaffOnboardingInput,
  UserSession,
} from "@almalink/shared";

export interface RegistrationStatusData {
  referenceId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  program: string;
  graduationYear: number;
  enrollmentNo?: string;
  submittedAt?: string;
  verificationStatus: string;
  verificationNote?: string | null;
  isVerified: boolean;
}

interface AuthResponse {
  status: string;
  message: string;
  data: {
    user: UserSession;
    token: string;
    alumniVerificationStatus?: string | null;
  };
}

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
  }): Promise<RegistrationStatusData> => {
    const res = await apiClient.get<{
      status: string;
      data: RegistrationStatusData;
    }>("/auth/registration-status", { params });
    return res.data.data;
  },

  resubmitRegistration: async (data: AlumniResubmitInput): Promise<RegistrationStatusData> => {
    const res = await apiClient.patch<{
      status: string;
      message: string;
      data: RegistrationStatusData;
    }>("/auth/registration-resubmit", data);
    return res.data.data;
  },

  login: async (credentials: LoginInput): Promise<AuthResponse["data"]> => {
    const res = await apiClient.post<AuthResponse>("/auth/login", credentials);
    return res.data.data;
  },

  getActiveSession: async (): Promise<{
    user: UserSession;
    alumniVerificationStatus: string | null;
  }> => {
    const stored = getStoredUser<UserSession & { alumniVerificationStatus?: string | null }>();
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
        res.data.data.alumniProfile?.verificationStatus ?? stored?.alumniVerificationStatus ?? null,
    };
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
