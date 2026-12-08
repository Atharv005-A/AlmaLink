import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlumniSidebar } from "@/components/layout/AlumniSidebar";
import { AlumniHeader } from "@/components/layout/AlumniHeader";
import { MetricCardsSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { authApi } from "@/api/auth.api";
import { useAlumniDashboard } from "@/api/alumni.api";
import { getStoredUser } from "@/lib/auth-storage";
import { User, Mail, ArrowRight, CheckCircle2, Clock } from "lucide-react";

export const AlumniHomePage: React.FC = () => {
  const [user, setUser] = useState<{
    fullName?: string;
    email?: string;
    program?: string | null;
    graduationYear?: number | null;
  } | null>(() => getStoredUser());

  const { data: dashboard, isLoading: dashboardLoading } = useAlumniDashboard();

  useEffect(() => {
    authApi
      .getCurrentUser()
      .then((session) => {
        if (session) setUser(session);
      })
      .catch(() => {});
  }, []);

  const fullName = dashboard?.fullName || user?.fullName || "Alumni Member";
  const firstName = fullName.split(" ")[0];

  // Live metrics from backend (no hardcoded mock numbers)
  const approvedContributions = dashboard?.approvedContributions ?? 0;
  const approvedPoints = dashboard?.approvedPoints ?? 0;
  const pendingCount = dashboard?.pendingCount ?? 0;

  const nextVisit = dashboard?.nextCampusVisit ?? null;
  const waitingInvite = dashboard?.waitingInvitation ?? null;

  const historyItems = dashboard?.contributionHistory ?? [];
  const pendingItems = dashboard?.pendingRecords ?? [];

  const totalCalculatedPoints = historyItems
    .filter((h) => h.status === "Approved")
    .reduce((sum, h) => sum + h.points, 0);

  const formatContributionDate = (dateValue: string) =>
    new Date(dateValue).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const renderApprovedStatusBadge = (status: string) => (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
      {status}
    </span>
  );

  const renderPendingStatusBadge = (isRejected: boolean) =>
    isRejected ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Rejected
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="h-3 w-3 text-amber-600" />
        Pending
      </span>
    );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Figma Persistent Sidebar */}
      <AlumniSidebar activeNav="home" />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AlumniHeader
          breadcrumbs={[
            { label: "My account", href: "/alumni/home" },
            { label: "Home & contributions" },
          ]}
        />

        <main className="flex-1 p-6 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Top Title Section (Figma 3314:47367) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Welcome back, {firstName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Your experience makes a difference. Here's your connection with IMCC.
              </p>
            </div>

            <Link
              to="/alumni/profile"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition-colors shrink-0 self-start sm:self-auto"
            >
              <User className="h-3.5 w-3.5 text-slate-500" />
              <span>Update my profile</span>
            </Link>
          </div>

          {/* Thank You Banner (Figma 3314:47367) */}
          <div className="bg-[#EEF2FF] border border-[#E0E7FF] rounded-xl p-4 sm:p-5">
            <h3 className="text-xs font-bold text-[#3730A3]">Thank you for giving back</h3>
            <p className="text-xs text-[#4338CA] mt-0.5 leading-relaxed">
              Your profile is verified. Invitations are matched to your expertise and availability.
            </p>
          </div>

          {/* 3 Metric Cards Grid (Figma 3314:47367) */}
          {dashboardLoading ? (
            <MetricCardsSkeleton
              count={3}
              columnsClassName="grid-cols-1 sm:grid-cols-3 sm:gap-5"
              label="Loading personal contribution metrics"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
              {/* Card 1 */}
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5">
                <p className="text-xs text-slate-500 font-medium">My approved contributions</p>
                <p className="text-3xl font-bold text-slate-900 mt-2">{approvedContributions}</p>
                <p className="text-[11px] text-slate-400 mt-2">Academic year 2026–27</p>
              </div>

              {/* Card 2 */}
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5">
                <p className="text-xs text-slate-500 font-medium">My approved points</p>
                <p className="text-3xl font-bold text-slate-900 mt-2">{approvedPoints}</p>
                <p className="text-[11px] text-slate-400 mt-2">Only your own records are visible</p>
              </div>

              {/* Card 3 */}
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5">
                <p className="text-xs text-slate-500 font-medium">My pending records</p>
                <p className="text-3xl font-bold text-slate-900 mt-2">{pendingCount}</p>
                <p className="text-[11px] text-slate-400 mt-2">Not counted until approved</p>
              </div>
            </div>
          )}

          {/* 2-Column Split: Next Campus Visit & Invitation Waiting */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Card: Your next campus visit */}
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <p className="text-sm font-bold text-slate-900">Your next campus visit</p>

                {nextVisit ? (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Accepted
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                        {nextVisit.cellName}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900">{nextVisit.title}</h3>

                    <div className="text-xs text-slate-600 space-y-0.5">
                      <p className="font-semibold text-slate-800">
                        {new Date(nextVisit.startAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                      <p className="text-slate-500">{nextVisit.venue}</p>
                    </div>

                    <div className="text-xs text-slate-500 pt-1 space-y-0.5 border-t border-slate-100">
                      <p>Coordinator · {nextVisit.coordinatorName}</p>
                      <p className="text-[11px] text-slate-400">
                        Please arrive 15 minutes early. Bring your laptop.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-500 space-y-1">
                    <p className="font-semibold text-slate-700">
                      No upcoming campus visit scheduled
                    </p>
                    <p className="text-[11px] text-slate-400">
                      When you accept an activity invitation, your campus schedule will appear here.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <Link
                  to="/alumni/invitations"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 text-slate-500" />
                  <span>View my invitations</span>
                </Link>
              </div>
            </div>

            {/* Right Card: An invitation is waiting */}
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <p className="text-sm font-bold text-slate-900">An invitation is waiting</p>

                {waitingInvite ? (
                  <>
                    <h3 className="text-base font-bold text-slate-900">{waitingInvite.title}</h3>

                    <div className="text-xs text-slate-600 space-y-0.5">
                      <p className="font-medium text-slate-700">
                        {waitingInvite.cellName} Cell · {waitingInvite.expectedRole}
                      </p>
                      <p className="text-slate-500">
                        Reply by{" "}
                        {new Date(waitingInvite.responseDeadline).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>

                    <div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                        Action Required
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-500 space-y-1">
                    <p className="font-semibold text-slate-700">No invitations awaiting RSVP</p>
                    <p className="text-[11px] text-slate-400">
                      New invitations matching your skills will show up here.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <Link
                  to="/alumni/invitations"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-iris hover:bg-brand-iris-hover text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <span>Review invitation</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Section: My contribution history (Figma 3314:47367) */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">My contribution history</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Your approved work, verified by the college.
              </p>
            </div>

            {dashboardLoading ? (
              <TableSkeleton
                rows={3}
                columns={5}
                showAvatar={false}
                label="Loading contribution history"
              />
            ) : historyItems.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No approved contributions recorded yet.
              </div>
            ) : (
              <>
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {historyItems.map((item, idx) => (
                    <div key={idx} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 leading-snug">
                          {item.activityTitle}
                        </p>
                        {renderApprovedStatusBadge(item.status)}
                      </div>
                      <p className="text-xs text-slate-600">
                        {item.categoryName} · {item.cellName}
                      </p>
                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <span className="text-slate-500">{formatContributionDate(item.date)}</span>
                        <span className="font-bold text-slate-900">{item.points} pts</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="My contribution history table"
                  className="hidden md:block overflow-x-auto focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/30"
                >
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th scope="col" className="py-3 px-5">
                          Date
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Activity
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Contribution / cell
                        </th>
                        <th scope="col" className="py-3 px-5">
                          My points
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {historyItems.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                            {formatContributionDate(item.date)}
                          </td>
                          <td className="py-3.5 px-5 font-semibold text-slate-900">
                            {item.activityTitle}
                          </td>
                          <td className="py-3.5 px-5 text-slate-600">
                            {item.categoryName} · {item.cellName}
                          </td>
                          <td className="py-3.5 px-5 font-bold text-slate-900">{item.points}</td>
                          <td className="py-3.5 px-5">{renderApprovedStatusBadge(item.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="p-4 sm:px-6 bg-slate-50/60 border-t border-slate-100 text-xs font-semibold text-slate-700">
              My approved total: {totalCalculatedPoints} points
            </div>
          </div>

          {/* Section: Pending & other records (Figma 3314:47367) */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Pending & other records</h2>
            </div>

            {dashboardLoading ? (
              <TableSkeleton
                rows={2}
                columns={5}
                showAvatar={false}
                label="Loading pending records"
              />
            ) : pendingItems.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No pending participation records right now.
              </div>
            ) : (
              <>
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {pendingItems.map((item, idx) => {
                    const isRejected = item.status === "Rejected";
                    return (
                      <div key={idx} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {item.activityTitle}
                          </p>
                          {renderPendingStatusBadge(isRejected)}
                        </div>
                        <p className="text-xs text-slate-600">
                          {item.categoryName} · {item.cellName}
                        </p>
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <span className="text-slate-500">
                            {formatContributionDate(item.date)}
                          </span>
                          <span className="font-bold text-slate-900">Counted: {item.points}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Pending and other participation records table"
                  className="hidden md:block overflow-x-auto focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/30"
                >
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th scope="col" className="py-3 px-5">
                          Date
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Activity
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Record detail
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Counted
                        </th>
                        <th scope="col" className="py-3 px-5">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {pendingItems.map((item, idx) => {
                        const isRejected = item.status === "Rejected";
                        return (
                          <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                              {formatContributionDate(item.date)}
                            </td>
                            <td className="py-3.5 px-5 font-semibold text-slate-900">
                              {item.activityTitle}
                            </td>
                            <td className="py-3.5 px-5 text-slate-600">
                              {item.categoryName} · {item.cellName}
                            </td>
                            <td className="py-3.5 px-5 font-bold text-slate-900">{item.points}</td>
                            <td className="py-3.5 px-5">{renderPendingStatusBadge(isRejected)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Note banner under pending table */}
            <div className="p-4 sm:p-5 bg-[#EEF2FF] border-t border-[#E0E7FF] text-xs">
              <h4 className="font-bold text-[#3730A3]">Pending is not the same as approved</h4>
              <p className="text-[#4338CA] mt-0.5 leading-relaxed">
                Records under review will be counted once approved by the college administration.
              </p>
            </div>
          </div>

          {/* Institutional Privacy Footer (Figma 3314:47367) */}
          <div className="pt-4 pb-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2 border-t border-slate-200/60">
            <span>IMCC AlmaLink · MES, Pune</span>
            <span>Only your records are visible</span>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AlumniHomePage;
