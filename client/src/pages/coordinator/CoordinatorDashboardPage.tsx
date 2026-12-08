import React from "react";
import { Link } from "react-router-dom";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { MetricCardsSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { useActivities } from "@/api/activities.api";
import { getStoredUser } from "@/lib/auth-storage";
import { Calendar, Clock, Plus, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";

export const CoordinatorDashboardPage: React.FC = () => {
  const user = getStoredUser();
  const coordinatorCellId = user?.cellId ?? undefined;
  const cellDisplayName = user?.cellName || "Assigned Cell";

  const { data: activities = [], isLoading: activitiesLoading } = useActivities(
    coordinatorCellId ? { cellId: coordinatorCellId } : {}
  );
  const cellActivities = coordinatorCellId
    ? activities.filter((a) => a.cellId === coordinatorCellId)
    : activities;

  const totalInvited = cellActivities.reduce((acc, a) => acc + (a.invitedCount || 0), 0);
  const totalAccepted = cellActivities.reduce((acc, a) => acc + (a.acceptedCount || 0), 0);
  const waitingResponses = Math.max(0, totalInvited - totalAccepted);
  const approvedParticipationsCount = cellActivities.reduce(
    (acc, a) => acc + (a.attendedCount || 0),
    0
  );
  const activitiesToReview = cellActivities.filter(
    (a) =>
      a.status === "ONGOING" ||
      (a.status === "COMPLETED" && !(a.attendedCount && a.attendedCount > 0))
  );
  const pendingAttendanceCount = activitiesToReview.length;

  const formatActivityDate = (startAt?: string | null) =>
    startAt
      ? new Date(startAt).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "TBD";

  const renderRsvpProgress = (invited: number, accepted: number, rsvpPercent: number) => (
    <div className="space-y-1 min-w-[140px]">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-emerald-700 font-semibold">
          {accepted} / {invited} accepted
        </span>
        {invited > 0 && <span className="text-slate-400 font-mono">{rsvpPercent}%</span>}
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${rsvpPercent}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      {/* 1. Left Persistent Sidebar (Figma Frame 3314:45305 & 3314:46128) */}
      <AdminSidebar activeNav="dashboard" />

      {/* 2. Right Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            { label: "Workspace", href: "/coordinator/dashboard" },
            { label: `${cellDisplayName} Dashboard` },
          ]}
        />

        {/* Main Container */}
        <main className="flex-1 p-6 sm:p-8 space-y-6 max-w-[1280px] w-full">
          {/* Hero Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Your {cellDisplayName} workspace
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Welcome, {user?.fullName || "Cell Coordinator"}. Coordinate expertise, not
                spreadsheets.
              </p>
            </div>

            <Link to="/coordinator/activities/create">
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-iris text-white font-semibold text-sm shadow-sm hover:bg-brand-iris/90 transition-all">
                <Plus className="h-4 w-4" />
                <span>Create activity</span>
              </button>
            </Link>
          </div>

          {/* Cell Scope Banner */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-900 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Assigned cell · {cellDisplayName}:</strong> Activities, invitations, and
              participation records shown here belong to {cellDisplayName} only. Institutional
              scoring policies and annual awards are overseen by college administration.
            </p>
          </div>

          {/* 4 Metric Summary Cards */}
          {activitiesLoading ? (
            <MetricCardsSkeleton count={4} label="Loading cell workspace metrics" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <span>Upcoming activities</span>
                  <Calendar className="h-4 w-4 text-blue-500" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                  {cellActivities.length}
                </p>
                <p className="text-xs text-slate-500 mt-1">{cellDisplayName} only</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <span>Approved participation</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                  {approvedParticipationsCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">Verified records</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <span>Waiting for responses</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                  {waitingResponses}
                </p>
                <p className="text-xs text-slate-500 mt-1">Open invitations in your cell</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <span>Pending records</span>
                  <AlertCircle className="h-4 w-4 text-orange-500" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                  {pendingAttendanceCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">Attendance reviews</p>
              </div>
            </div>
          )}

          {/* Section 1: Your Next Activities */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Your next activities</h3>
              <Link
                to="/coordinator/activities"
                className="text-xs font-semibold text-brand-iris hover:underline"
              >
                View all activities →
              </Link>
            </div>

            {activitiesLoading ? (
              <TableSkeleton
                rows={4}
                columns={4}
                showAvatar={false}
                label="Loading cell activities"
              />
            ) : cellActivities.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center justify-center">
                <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                  <Calendar className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700">
                  No activities created yet for your cell
                </p>
                <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                  Click 'Create activity' to schedule your first alumni engagement event.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden space-y-2.5">
                  {cellActivities.map((act) => {
                    const invited = act.invitedCount || 0;
                    const accepted = act.acceptedCount || 0;
                    const rsvpPercent =
                      invited > 0 ? Math.min(100, Math.round((accepted / invited) * 100)) : 0;
                    return (
                      <div
                        key={act.activityId}
                        className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{act.title}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {formatActivityDate(act.startAt)}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 shrink-0">
                            {act.status}
                          </span>
                        </div>
                        {renderRsvpProgress(invited, accepted, rsvpPercent)}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Your next activities table"
                  className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/30"
                >
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                        <th scope="col" className="py-2.5 px-4">
                          Activity
                        </th>
                        <th scope="col" className="py-2.5 px-4">
                          Date
                        </th>
                        <th scope="col" className="py-2.5 px-4">
                          Alumni RSVPs
                        </th>
                        <th scope="col" className="py-2.5 px-4 text-right">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-xs">
                      {cellActivities.map((act) => {
                        const invited = act.invitedCount || 0;
                        const accepted = act.acceptedCount || 0;
                        const rsvpPercent =
                          invited > 0 ? Math.min(100, Math.round((accepted / invited) * 100)) : 0;
                        return (
                          <tr key={act.activityId}>
                            <td className="py-3 px-4 font-semibold text-slate-900">{act.title}</td>
                            <td className="py-3 px-4 text-slate-500">
                              {formatActivityDate(act.startAt)}
                            </td>
                            <td className="py-3 px-4">
                              {renderRsvpProgress(invited, accepted, rsvpPercent)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                {act.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Section 2: Participation to Review */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Participation to review</h3>
              <span className="text-xs text-slate-500">{cellDisplayName} records</span>
            </div>

            {activitiesToReview.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center justify-center">
                <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700">
                  No participation records to review
                </p>
                <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                  Attendance scoring and participation records will appear here after events
                  conclude.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl text-xs">
                {activitiesToReview.map((act) => (
                  <div
                    key={act.activityId}
                    className="p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{act.title}</p>
                      <p className="text-slate-500 mt-0.5">
                        {act.acceptedCount || 0} confirmed alumni · {act.pointsWeight} pts
                      </p>
                    </div>
                    <Link
                      to={`/coordinator/activities/${act.activityId}/participation`}
                      className="px-3 py-1.5 rounded-lg bg-brand-iris/10 text-brand-iris font-semibold hover:bg-brand-iris hover:text-white transition-colors"
                    >
                      Record Attendance
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 rounded-xl bg-slate-100/70 border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between">
            <span>
              Normal entries within the rubric can be approved by you for {cellDisplayName}.
              Contributions outside your assigned cell remain hidden.
            </span>
            <span className="text-[11px] text-slate-400 font-medium">
              MES IMCC Pune · 2026–2027
            </span>
          </div>
        </main>
      </div>
    </div>
  );
};

export default CoordinatorDashboardPage;
