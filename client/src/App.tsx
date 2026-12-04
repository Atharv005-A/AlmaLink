import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Role } from "@almalink/shared";
import { ProtectedRoute } from "@/components/common/ProtectedRoute";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { StaffOnboardingPage } from "@/pages/auth/StaffOnboardingPage";
import { RegistrationPendingPage } from "@/pages/alumni/RegistrationPendingPage";
import { AlumniHomePage } from "@/pages/alumni/AlumniHomePage";
import { VerificationQueuePage } from "@/pages/admin/VerificationQueuePage";
import { VerificationReviewPage } from "@/pages/admin/VerificationReviewPage";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { CoordinatorDashboardPage } from "@/pages/coordinator/CoordinatorDashboardPage";
import { ActivitiesListPage } from "@/pages/coordinator/ActivitiesListPage";
import { CreateActivityPage } from "@/pages/coordinator/CreateActivityPage";
import { FindAndInvitePage } from "@/pages/coordinator/FindAndInvitePage";
import { InvitationTrackingPage } from "@/pages/coordinator/InvitationTrackingPage";
import { InvitationsHubPage } from "@/pages/alumni/InvitationsHubPage";
import { AlumniProfilePage } from "@/pages/alumni/AlumniProfilePage";
import { AttendanceRecordingPage } from "@/pages/coordinator/AttendanceRecordingPage";
import { ScoringRubricPage } from "@/pages/admin/ScoringRubricPage";
import { LeaderboardPage } from "@/pages/admin/LeaderboardPage";
import { AwardsManagementPage } from "@/pages/admin/AwardsManagementPage";
import { StaffAndCellsPage } from "@/pages/admin/StaffAndCellsPage";
import { CreateCellPage } from "@/pages/admin/CreateCellPage";
import { InviteStaffPage } from "@/pages/admin/InviteStaffPage";
import { AlumniDirectoryPage } from "@/pages/admin/AlumniDirectoryPage";
import { AlumniDetailPage } from "@/pages/admin/AlumniDetailPage";
import { ReportsPage } from "@/pages/admin/ReportsPage";
import { AuditLogPage } from "@/pages/admin/AuditLogPage";
import { NotificationsPage } from "@/pages/admin/NotificationsPage";
import { AlumniNotificationsPage } from "@/pages/alumni/AlumniNotificationsPage";

// TanStack Query client — manages all data fetching, caching, and invalidation
// staleTime: 60s means data fetched in the last 60s is used from cache without refetching
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1 },
  },
});

export const App: React.FC = () => {
  return (
    // QueryClientProvider wraps the entire app so ALL components can use TanStack Query hooks
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Module 1 & 2: Public Authentication & Registration Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/onboarding/staff" element={<StaffOnboardingPage />} />

          {/* Module 2: Alumni Registration Status & Admin Verification Queue */}
          <Route path="/alumni/pending" element={<RegistrationPendingPage />} />
          <Route
            path="/admin/verifications"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <VerificationQueuePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/verifications/:id"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <VerificationReviewPage />
              </ProtectedRoute>
            }
          />

          {/* Module 5: Staff & Cells Management (Admin Portal) */}
          <Route
            path="/admin/staff"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <StaffAndCellsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/cells/create"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <CreateCellPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff/invite"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <InviteStaffPage />
              </ProtectedRoute>
            }
          />
          {/* Module 8: Security & Governance Audit Log */}
          <Route
            path="/admin/audit"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AuditLogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AuditLogPage />
              </ProtectedRoute>
            }
          />

          {/* Module 3 & 4: Activity & Event Management (Cell Coordinator Workspace) */}
          <Route
            path="/coordinator/activities"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <ActivitiesListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/activities/create"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <CreateActivityPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/activities/:id/invite"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <FindAndInvitePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/activities/:id/match"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <FindAndInvitePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/activities/:id/invitations"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <InvitationTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/activities/:id/invites"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <InvitationTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/invitations"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <InvitationTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/invitations"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <InvitationTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <ActivitiesListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/create"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <CreateActivityPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/:id/invite"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <FindAndInvitePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/:id/match"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <FindAndInvitePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/:id/invitations"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <InvitationTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/:id/invites"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <InvitationTrackingPage />
              </ProtectedRoute>
            }
          />
          {/* Module 6: Attendance Recording & Contribution Points */}
          <Route
            path="/coordinator/activities/:id/participation"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AttendanceRecordingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/activities/:id/attendance"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AttendanceRecordingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/participation"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AttendanceRecordingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/:id/participation"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AttendanceRecordingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activities/:id/attendance"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AttendanceRecordingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/participation"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AttendanceRecordingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/rubric"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <ScoringRubricPage />
              </ProtectedRoute>
            }
          />
          {/* Module 7: Private Staff Leaderboard & Annual Awards */}
          <Route
            path="/admin/leaderboard"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <LeaderboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/leaderboard"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <LeaderboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/awards"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AwardsManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/awards"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AwardsManagementPage />
              </ProtectedRoute>
            }
          />
          {/* Module 4: Alumni Invitations Hub (Alumni Portal) */}
          <Route
            path="/alumni/invitations"
            element={
              <ProtectedRoute allowedRoles={[Role.ALUMNI, Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <InvitationsHubPage />
              </ProtectedRoute>
            }
          />

          {/* Post-Login Workspaces */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/dashboard"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <CoordinatorDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/alumni/profile"
            element={
              <ProtectedRoute allowedRoles={[Role.ALUMNI, Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AlumniProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/alumni/home"
            element={
              <ProtectedRoute allowedRoles={[Role.ALUMNI, Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AlumniHomePage />
              </ProtectedRoute>
            }
          />
          {/* Module 8: Alumni Directory, Reports, Audit Logs, and Notifications */}
          <Route
            path="/admin/alumni"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AlumniDirectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/alumni"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AlumniDirectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/alumni/:id"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <AlumniDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notifications"
            element={
              <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coordinator/notifications"
            element={
              <ProtectedRoute
                allowedRoles={[Role.SUPER_ADMIN, Role.COLLEGE_ADMIN, Role.CELL_COORDINATOR]}
              >
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/alumni/notifications"
            element={
              <ProtectedRoute allowedRoles={[Role.ALUMNI, Role.SUPER_ADMIN, Role.COLLEGE_ADMIN]}>
                <AlumniNotificationsPage />
              </ProtectedRoute>
            }
          />

          {/* Default Redirect to Login */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Fallback 404 */}
          <Route
            path="*"
            element={
              <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
                <h1 className="text-4xl font-bold text-slate-900">404</h1>
                <p className="text-sm text-slate-500 mt-2">Page not found</p>
                <Link
                  to="/login"
                  className="mt-4 text-xs font-semibold text-brand-iris hover:underline"
                >
                  Back to Sign In
                </Link>
              </div>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
