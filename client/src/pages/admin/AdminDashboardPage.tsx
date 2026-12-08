import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { MetricCardsSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { useVerificationQueue, VerificationQueueStats } from "@/api/verifications.api";
import { useActivities } from "@/api/activities.api";
import { useCells } from "@/api/staff-cells.api";
import { reportsApi } from "@/api/reports.api";
import { getStoredUser } from "@/lib/auth-storage";
import {
  Users,
  CheckCircle2,
  Clock,
  Calendar,
  ArrowRight,
  TrendingUp,
  Mail,
  ChevronRight,
  Download,
  FolderPlus,
  UserPlus,
  AlertCircle,
} from "lucide-react";

const DEFAULT_QUEUE_STATS: VerificationQueueStats = {
  awaitingReviewCount: 0,
  changesRequestedCount: 0,
  verifiedCount: 0,
  rejectedCount: 0,
  inactiveCount: 0,
  verifiedThisMonthCount: 0,
  oldestPendingDays: 0,
};

export const AdminDashboardPage: React.FC = () => {
  const user = getStoredUser() ?? {
    fullName: "College Administrator",
    email: "",
  };

  const [exportingReport, setExportingReport] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: verifiedQueueData, isLoading: verifiedLoading } = useVerificationQueue({
    status: "VERIFIED",
    page: 1,
    limit: 5,
  });
  const stats = verifiedQueueData?.stats ?? DEFAULT_QUEUE_STATS;
  const recentVerifiedAlumni = verifiedQueueData?.requests ?? [];

  const { data: activities = [], isLoading: activitiesLoading } = useActivities();
  const { data: cellsList = [] } = useCells();
  const { data: reportsSummaryRes, isLoading: reportsLoading } = useQuery({
    queryKey: ["reports-summary"],
    queryFn: () => reportsApi.getSummary(),
  });
  const isInitialDashboardLoading = verifiedLoading || activitiesLoading || reportsLoading;

  const reportsSummary = reportsSummaryRes?.data;
  const engagedAlumniCount = reportsSummary?.alumni?.engaged ?? 0;

  const currentDateFormatted = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const totalInvited =
    reportsSummary?.activities?.totalInvitations ??
    activities.reduce((acc, a) => acc + (a.invitedCount || 0), 0);
  const totalAccepted =
    reportsSummary?.activities?.acceptedInvitations ??
    activities.reduce((acc, a) => acc + (a.acceptedCount || 0), 0);
  const totalAttended =
    reportsSummary?.engagement?.totalAttendedParticipations ??
    activities.reduce((acc, a) => acc + (a.attendedCount || 0), 0);
  const totalAwaiting = Math.max(0, totalInvited - totalAccepted);
  const responseRate =
    reportsSummary?.activities?.acceptanceRate ??
    (totalInvited > 0 ? Math.round((totalAccepted / totalInvited) * 100) : 0);

  const cellMetrics =
    reportsSummary?.engagement?.cellBreakdown && reportsSummary.engagement.cellBreakdown.length > 0
      ? reportsSummary.engagement.cellBreakdown
      : cellsList.map((cell) => ({
          cellId: cell.cellId,
          name: cell.name,
          code: cell.code,
          activityCount: activities.filter((a) => a.cellId === cell.cellId).length,
          participationCount: cell.approvedRecordsCount || 0,
          pointsAwarded: 0,
        }));

  const hasParticipationMetrics = cellMetrics.some((c) => c.participationCount > 0);
  const maxCellMetric = Math.max(
    1,
    ...cellMetrics.map((c) => (hasParticipationMetrics ? c.participationCount : c.activityCount))
  );

  const handleExportSummary = async () => {
    setExportingReport(true);
    setExportError(null);
    try {
      await reportsApi.downloadExport(
        "csv",
        { type: "activities" },
        "alumni_engagement_summary.csv"
      );
    } catch {
      setExportError("Failed to export summary report. Please verify your session and try again.");
    } finally {
      setExportingReport(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      {/* 1. Left Persistent Sidebar (Figma Shell A - 236px) */}
      <AdminSidebar activeNav="dashboard" />

      {/* 2. Right Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Workspace Header: Breadcrumbs & Profile Pill */}
        <AdminHeader
          breadcrumbs={[{ label: "Workspace", href: "/admin/dashboard" }, { label: "Dashboard" }]}
        />

        {/* Workspace Main Page Content */}
        <main className="flex-1 p-6 sm:p-8 space-y-6 max-w-[1280px] w-full">
          {/* Hero Header, Date Pill & Quick Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                A stronger alumni community
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Good morning, {user.fullName || "Administrator"}. Here's your college engagement
                overview.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-semibold text-slate-700">
                <Calendar className="h-4 w-4 text-[#5D5FEF]" />
                <span>{currentDateFormatted}</span>
              </div>

              <button
                type="button"
                onClick={handleExportSummary}
                disabled={exportingReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span>{exportingReport ? "Exporting..." : "Export Summary Report"}</span>
              </button>

              <Link
                to="/admin/cells/create"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <FolderPlus className="h-3.5 w-3.5 text-[#5D5FEF]" />
                <span>Create Cell</span>
              </Link>

              <Link
                to="/admin/staff/invite"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5D5FEF] hover:bg-[#4B4DDB] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Staff Coordinator</span>
              </Link>
            </div>
          </div>

          {exportError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{exportError}</span>
              </div>
              <button
                type="button"
                onClick={() => setExportError(null)}
                className="font-semibold hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* 4 Metric Summary Cards */}
          {isInitialDashboardLoading ? (
            <MetricCardsSkeleton count={4} label="Loading dashboard summary metrics" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Verified Alumni */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <span>Verified alumni</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {stats.verifiedCount}
                  </p>
                </div>
                <p className="text-xs font-medium text-emerald-700 mt-3">
                  {stats.verifiedThisMonthCount > 0
                    ? `+${stats.verifiedThisMonthCount} verified this month`
                    : "0 verified this month"}
                </p>
              </div>

              {/* Card 2: Pending Verifications */}
              <Link
                to="/admin/verifications"
                className="group bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 flex flex-col justify-between hover:border-amber-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <span>Pending verifications</span>
                    <Clock className="h-4 w-4 text-amber-500" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono group-hover:text-amber-600 transition-colors">
                    {stats.awaitingReviewCount}
                  </p>
                </div>
                <div className="flex items-center justify-between mt-3 text-xs">
                  <span className="font-medium text-amber-700">
                    {stats.changesRequestedCount > 0
                      ? `${stats.changesRequestedCount} need follow-up`
                      : "0 need follow-up"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              {/* Card 3: Campus Activities Summary (Read-only overview) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <span>Upcoming activities</span>
                    <Calendar className="h-4 w-4 text-[#5D5FEF]" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {activities.length}
                  </p>
                </div>
                <div className="flex items-center justify-between mt-3 text-xs">
                  <span className="font-medium text-slate-500">Managed by cell coordinators</span>
                </div>
              </div>

              {/* Card 4: Engaged Alumni */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <span>Engaged alumni</span>
                    <Users className="h-4 w-4 text-blue-500" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {engagedAlumniCount}
                  </p>
                </div>
                <p className="text-xs font-medium text-slate-500 mt-3">
                  Unique alumni contributors
                </p>
              </div>
            </div>
          )}

          {/* Row 2: Analytics & Status Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Participation Trend Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Participation trend</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Approved participation records</p>
                </div>
                <TrendingUp className="h-5 w-5 text-slate-400" />
              </div>

              {totalAttended > 0 ? (
                <div className="space-y-3 py-4">
                  <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div>
                      <p className="text-xs font-medium text-emerald-700">
                        Verified Participations
                      </p>
                      <p className="text-2xl font-bold text-emerald-900 font-mono mt-0.5">
                        {totalAttended} records
                      </p>
                    </div>
                    <Link
                      to="/admin/reports"
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      View full report →
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center flex flex-col items-center justify-center">
                  <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">
                    No participation records yet
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                    As alumni attend campus activities and attendance is verified, trends will
                    appear here.
                  </p>
                </div>
              )}

              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                Only approved, verified participation is included.
              </p>
            </div>

            {/* Invitations by Status Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Invitations by status</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {totalInvited} invitations dispatched
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                    {responseRate}% response rate
                  </span>
                  <Mail className="h-5 w-5 text-blue-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-center">
                <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-100">
                  <p className="text-xs font-bold text-blue-700 font-mono">{totalInvited}</p>
                  <p className="text-[10px] text-blue-600 font-medium mt-0.5">Sent</p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <p className="text-xs font-bold text-emerald-700 font-mono">{totalAccepted}</p>
                  <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Accepted</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-700 font-mono">{totalAwaiting}</p>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">Awaiting</p>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-100">
                  <p className="text-xs font-bold text-amber-700 font-mono">{totalAttended}</p>
                  <p className="text-[10px] text-amber-600 font-medium mt-0.5">Attended</p>
                </div>
              </div>

              {totalInvited > 0 ? (
                <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, responseRate))}%` }}
                  />
                </div>
              ) : (
                <div className="py-6 text-center text-[11px] text-slate-400">
                  No invitations dispatched yet. Invitations sent for activities will track here.
                </div>
              )}

              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                Overall acceptance rate: {responseRate}% across all college cells.
              </p>
            </div>
          </div>

          {/* Row 3: Engagement by Cell Bar Chart & Needs Attention */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Engagement by Cell (Visual Bar Chart) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Engagement by cell</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {hasParticipationMetrics
                      ? "Approved participations and hosted activities"
                      : "Activities scheduled by cell"}
                  </p>
                </div>
                <Link
                  to="/admin/reports"
                  className="text-xs font-semibold text-[#5D5FEF] hover:underline flex items-center gap-1"
                >
                  <span>Full analytics</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {cellMetrics.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  No college cells configured yet.
                </div>
              ) : (
                <div className="space-y-3.5 pt-1">
                  {cellMetrics.map((cell) => {
                    const primaryMetric = hasParticipationMetrics
                      ? cell.participationCount
                      : cell.activityCount;
                    const widthPct =
                      primaryMetric > 0
                        ? Math.max(8, Math.round((primaryMetric / maxCellMetric) * 100))
                        : 0;

                    return (
                      <div key={cell.cellId} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">{cell.name}</span>
                          <span className="font-mono font-semibold text-slate-700">
                            {hasParticipationMetrics
                              ? `${cell.participationCount} ${cell.participationCount === 1 ? "record" : "records"} · ${cell.activityCount} ${cell.activityCount === 1 ? "activity" : "activities"}`
                              : `${cell.activityCount} ${cell.activityCount === 1 ? "activity" : "activities"}`}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#5D5FEF] transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Needs Your Attention */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900">Needs your attention</h3>

                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                  {stats.awaitingReviewCount > 0 ? (
                    <Link
                      to="/admin/verifications"
                      className="p-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
                    >
                      <span className="font-semibold text-slate-700">
                        Verify new alumni registrations
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                        {stats.awaitingReviewCount} pending
                      </span>
                    </Link>
                  ) : null}

                  {stats.changesRequestedCount > 0 ? (
                    <Link
                      to="/admin/verifications"
                      className="p-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
                    >
                      <span className="font-semibold text-slate-700">
                        Alumni pending follow-up (Changes Requested)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">
                        {stats.changesRequestedCount} pending
                      </span>
                    </Link>
                  ) : null}

                  {stats.awaitingReviewCount === 0 && stats.changesRequestedCount === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 flex flex-col items-center">
                      <CheckCircle2 className="h-6 w-6 text-emerald-500 mb-1" />
                      <span className="font-semibold text-slate-700">All caught up!</span>
                      <span className="text-[11px] text-slate-400 mt-0.5">
                        No pending registration reviews or actions requiring attention.
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              <Link to="/admin/verifications" className="block pt-2">
                <button className="w-full py-2.5 rounded-xl bg-[#5D5FEF] hover:bg-[#5D5FEF]/90 text-white font-semibold text-xs shadow-sm transition-all flex items-center justify-center gap-2">
                  <span>Open verification queue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </Link>
            </div>
          </div>

          {/* Row 4: Coming Up On Campus & Latest Verified Alumni */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Coming Up On Campus */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Coming up on campus</h3>
                <Link
                  to="/admin/reports"
                  className="text-xs font-semibold text-[#5D5FEF] hover:underline flex items-center gap-1"
                >
                  <span>View engagement reports</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {activitiesLoading ? (
                <TableSkeleton
                  rows={3}
                  columns={4}
                  showAvatar={false}
                  label="Loading campus activities"
                />
              ) : activities.length === 0 ? (
                <div className="py-8 text-center flex flex-col items-center justify-center">
                  <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">
                    No campus activities scheduled yet
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                    Activities created by cell coordinators will appear here with live RSVP
                    tracking.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile Cards (< 768px) */}
                  <div className="md:hidden space-y-2.5">
                    {activities.slice(0, 5).map((act) => (
                      <div
                        key={act.activityId}
                        className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {act.title}
                          </p>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            {act.acceptedCount || 0} / {act.invitedCount || 0} accepted
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{act.cellName || "General"}</span>
                          <span>
                            {act.startAt
                              ? new Date(act.startAt).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                })
                              : "TBD"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table (>= 768px) */}
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Coming up on campus table"
                    className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/30"
                  >
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                          <th scope="col" className="py-2.5 px-4">
                            Activity
                          </th>
                          <th scope="col" className="py-2.5 px-4">
                            Cell
                          </th>
                          <th scope="col" className="py-2.5 px-4">
                            When
                          </th>
                          <th scope="col" className="py-2.5 px-4 text-right">
                            Alumni responses
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-xs">
                        {activities.slice(0, 5).map((act) => (
                          <tr key={act.activityId}>
                            <td className="py-3 px-4 font-semibold text-slate-900">{act.title}</td>
                            <td className="py-3 px-4 text-slate-600">
                              {act.cellName || "General"}
                            </td>
                            <td className="py-3 px-4 text-slate-500">
                              {act.startAt
                                ? new Date(act.startAt).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                  })
                                : "TBD"}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                              {act.acceptedCount || 0} accepted / {act.invitedCount || 0} sent
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Latest Verified Alumni */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Latest verified alumni</h3>
                <Link
                  to="/admin/alumni"
                  className="text-xs font-semibold text-[#5D5FEF] hover:underline flex items-center gap-1"
                >
                  <span>View directory</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {verifiedLoading ? (
                <TableSkeleton
                  rows={3}
                  columns={3}
                  showAvatar={false}
                  label="Loading verified alumni"
                />
              ) : recentVerifiedAlumni.length === 0 ? (
                <div className="py-8 text-center flex flex-col items-center justify-center">
                  <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                    <Users className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">No verified alumni yet</p>
                  <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                    Newly approved alumni registrations will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {recentVerifiedAlumni.map((alum) => (
                    <Link
                      key={alum.alumniId}
                      to={`/admin/alumni/${alum.alumniId}`}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {alum.fullName}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 shrink-0">
                            {alum.referenceId}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {alum.program} · Class of {alum.graduationYear}
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-emerald-700 shrink-0">
                        {alum.verifiedAt
                          ? `Verified ${new Date(alum.verifiedAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })}`
                          : "Verified"}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 rounded-xl bg-slate-100/70 border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between">
            <span>IMCC AlmaLink · MES, Pune</span>
            <span className="text-[11px] text-slate-400 font-medium">
              Academic year · 1 Jul 2026 – 30 Jun 2027
            </span>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboardPage;
