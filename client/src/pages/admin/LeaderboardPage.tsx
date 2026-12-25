/**
 * LeaderboardPage.tsx
 * -------------------------------------------------
 * Module 7: Private Internal Staff Leaderboard (Figma Frame 3314:46444)
 *
 * RESTRICTED TO COLLEGE STAFF ONLY (Admins & Coordinators)
 * Shows aggregated alumni contribution points, rank tiering,
 * cell affiliation, and activity breakdown modals.
 * -------------------------------------------------
 */

import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useLeaderboard, useAwardWinner, LeaderboardEntryDTO } from "@/api/awards.api";
import { useCells } from "@/api/staff-cells.api";
import { getStoredUser } from "@/lib/auth-storage";
import { getCurrentAcademicYear, getRecentAcademicYears, getErrorMessage } from "@/lib/utils";
import {
  Trophy,
  Award,
  Search,
  Filter,
  Calendar,
  Building2,
  GraduationCap,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  AlertCircle,
  X,
  Star,
  CheckCircle2,
} from "lucide-react";

export const LeaderboardPage: React.FC = () => {
  const recentAcademicYears = useMemo(() => getRecentAcademicYears(3), []);
  const currentAcademicYear = recentAcademicYears[0] || getCurrentAcademicYear();
  const [academicYear, setAcademicYear] = useState<string>(currentAcademicYear);
  const [selectedCellId, setSelectedCellId] = useState<number | "ALL">("ALL");
  const [batchFilter, setBatchFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedAlumnus, setSelectedAlumnus] = useState<LeaderboardEntryDTO | null>(null);

  const currentUser = getStoredUser();
  const isCoordinator = currentUser?.role === "CELL_COORDINATOR";

  const { data: cellsList = [] } = useCells(!isCoordinator);
  const filterCells = useMemo(() => {
    if (!isCoordinator) return cellsList;
    if (currentUser?.cellId && currentUser?.cellName) {
      return [{ cellId: currentUser.cellId, name: currentUser.cellName }];
    }
    return [];
  }, [isCoordinator, cellsList, currentUser?.cellId, currentUser?.cellName]);
  const cellIdParam = selectedCellId === "ALL" ? undefined : selectedCellId;
  const batchParam = batchFilter !== "ALL" ? parseInt(batchFilter, 10) : undefined;

  const {
    data: leaderboard = [],
    isLoading,
    isError: isLeaderboardError,
    error: leaderboardError,
  } = useLeaderboard({
    academicYear,
    cellId: cellIdParam,
    batch: batchParam,
  });
  const { data: announcedWinner } = useAwardWinner(academicYear);

  // Dynamic batch list combining recent graduation years + any batches present in leaderboard
  const availableBatches = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<number>(Array.from({ length: 8 }, (_, idx) => currentYear - idx));
    leaderboard.forEach((item) => {
      if (item.graduationYear) years.add(item.graduationYear);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [leaderboard]);

  // Client-side search filtering
  const filteredList = leaderboard.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.alumniName.toLowerCase().includes(q) ||
      (item.email && item.email.toLowerCase().includes(q)) ||
      (item.primaryCellName && item.primaryCellName.toLowerCase().includes(q))
    );
  });

  // KPI Calculations
  const topContributor = leaderboard[0];
  const totalVerifiedPoints = leaderboard.reduce((acc, curr) => acc + curr.totalPoints, 0);
  const activeContributorsCount = leaderboard.length;
  const avgPoints =
    activeContributorsCount > 0 ? Math.round(totalVerifiedPoints / activeContributorsCount) : 0;

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-slate-800 antialiased flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <AdminSidebar activeNav="leaderboard" />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            {
              label: "Workspace",
              href: isCoordinator ? "/coordinator/dashboard" : "/admin/dashboard",
            },
            { label: "Leaderboard" },
          ]}
        />

        <main className="flex-1 p-6 sm:p-8 space-y-6 max-w-[1280px] w-full">
          {/* Page Header — consistent dimensions with Admin shell */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  Internal Staff Only — Confidential
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-brand-iris border border-brand-iris/20">
                  Academic Session {academicYear}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Alumni Contribution Leaderboard
              </h1>
              <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                Real-time aggregated points earned through verified guest lectures, hackathon
                judging, student project mentorships, and mock interviews across all IMCC cells.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                to={isCoordinator ? "/coordinator/awards" : "/admin/awards"}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-iris hover:bg-brand-iris/90 text-white font-semibold text-sm transition-all shadow-sm shrink-0"
              >
                <Award className="w-4 h-4" />
                <span>Annual Awards Voting</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Query Error Alert */}
          {isLeaderboardError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {getErrorMessage(
                  leaderboardError,
                  "Failed to load leaderboard rankings. Please refresh the page."
                )}
              </span>
            </div>
          )}

          {/* Official Announced Annual Award Winner Spotlight */}
          {announcedWinner && (
            <div className="bg-gradient-to-r from-amber-50 via-white to-indigo-50 rounded-2xl border-2 border-amber-300/80 p-5 sm:p-6 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-wide">
                        Annual Alumni Contributor of the Year · AY {academicYear}
                      </span>
                      {announcedWinner.voteCount !== null &&
                        announcedWinner.voteCount !== undefined && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {announcedWinner.voteCount} Official Votes
                          </span>
                        )}
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                      {announcedWinner.alumniName}{" "}
                      <span className="text-sm font-medium text-slate-500">
                        ({announcedWinner.program} &apos;
                        {String(announcedWinner.graduationYear ?? "").slice(-2)} •{" "}
                        {announcedWinner.cellName})
                      </span>
                    </h2>
                    <p className="text-xs text-slate-600 italic max-w-3xl">
                      &ldquo;{announcedWinner.justification}&rdquo;
                    </p>
                  </div>
                </div>

                <Link
                  to={isCoordinator ? "/coordinator/awards" : "/admin/awards"}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-xs shrink-0 self-start lg:self-center transition-colors"
                >
                  <Award className="w-4 h-4" />
                  <span>View Winner Certificate</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Metric KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Top Ranked Alumnus
                </span>
                <Trophy className="w-5 h-5 text-amber-500" />
              </div>
              <div className="text-xl font-bold text-slate-900 truncate">
                {topContributor ? topContributor.alumniName : "—"}
              </div>
              <div className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {topContributor ? `${topContributor.totalPoints} Verified Points` : "No points yet"}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Total Points Awarded
                </span>
                <Star className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{totalVerifiedPoints}</div>
              <div className="text-xs text-slate-500 mt-1">Across all approved activities</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Active Contributors
                </span>
                <GraduationCap className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{activeContributorsCount}</div>
              <div className="text-xs text-slate-500 mt-1">Participated in AY {academicYear}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Avg Points</span>
                <Award className="w-5 h-5 text-violet-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{avgPoints} pts</div>
              <div className="text-xs text-slate-500 mt-1">Per active alumnus</div>
            </div>
          </div>

          {/* Filters & Search Toolbar */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Cell Filter Tabs (Dynamic from College Cells API) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setSelectedCellId("ALL")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    selectedCellId === "ALL"
                      ? "bg-brand-iris text-white shadow-sm"
                      : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                  }`}
                >
                  All Cells
                </button>
                {filterCells.map((cell) => (
                  <button
                    key={cell.cellId}
                    onClick={() => setSelectedCellId(cell.cellId)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      selectedCellId === cell.cellId
                        ? "bg-brand-iris text-white shadow-sm"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                    }`}
                  >
                    {cell.name}
                  </button>
                ))}
              </div>

              {/* Right Side Controls */}
              <div className="flex flex-wrap items-center gap-3">
                {/* Academic Year Selector */}
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>Year:</span>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {recentAcademicYears.map((yr, idx) => (
                      <option key={yr} value={yr}>
                        {idx === 0 ? `${yr} (Current)` : yr}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Batch Selector */}
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Filter className="w-4 h-4 text-slate-400" />
                  <span>Batch:</span>
                  <select
                    value={batchFilter}
                    onChange={(e) => setBatchFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ALL">All Batches</option>
                    {availableBatches.map((yr) => (
                      <option key={yr} value={yr}>
                        Class of {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search alumni by name, email, or affiliated cell..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Leaderboard Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">
                  Official Rankings — Session {academicYear}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Points ledger is immutable and updated post event attendance confirmation.
                </p>
              </div>
              <span className="text-xs font-medium px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full">
                {filteredList.length} Ranked Alumni
              </span>
            </div>

            {isLoading ? (
              <TableSkeleton
                rows={5}
                columns={6}
                showAvatar={false}
                label="Loading internal leaderboard rankings"
              />
            ) : filteredList.length === 0 ? (
              <div className="p-12 text-center">
                <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h4 className="font-medium text-slate-700 text-sm">No alumni records found</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  No verified participations matched your selected cell, batch, or search filters.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredList.map((entry) => (
                    <div key={entry.alumniId} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {entry.rank === 1
                              ? "🥇"
                              : entry.rank === 2
                                ? "🥈"
                                : entry.rank === 3
                                  ? "🥉"
                                  : `#${entry.rank}`}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-sm text-slate-900 truncate">
                                {entry.alumniName}
                              </span>
                              {announcedWinner?.alumniId === entry.alumniId && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                  🏆 Winner
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 truncate">{entry.email}</p>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                          {entry.totalPoints} pts
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            {entry.program}
                            {entry.graduationYear
                              ? ` '${String(entry.graduationYear).slice(-2)}`
                              : ""}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100 font-medium">
                            {entry.primaryCellName || "General Engagement"}
                          </span>
                        </div>
                        <button
                          onClick={() => setSelectedAlumnus(entry)}
                          className="px-3 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 font-medium rounded-lg transition-colors"
                        >
                          View Breakdown
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div
                  role="region"
                  aria-label="Alumni contribution leaderboard"
                  className="hidden md:block overflow-x-auto"
                >
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                        <th scope="col" className="py-3 px-4 w-16 text-center">
                          Rank
                        </th>
                        <th scope="col" className="py-3 px-4">
                          Alumnus Information
                        </th>
                        <th scope="col" className="py-3 px-4">
                          Program & Batch
                        </th>
                        <th scope="col" className="py-3 px-4">
                          Primary Cell Contribution
                        </th>
                        <th scope="col" className="py-3 px-4 text-center">
                          Events Attended
                        </th>
                        <th scope="col" className="py-3 px-4 text-center">
                          Total Verified Points
                        </th>
                        <th scope="col" className="py-3 px-4 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredList.map((entry) => {
                        const isTop1 = entry.rank === 1;
                        const isTop2 = entry.rank === 2;
                        const isTop3 = entry.rank === 3;

                        return (
                          <tr
                            key={entry.alumniId}
                            className="hover:bg-indigo-50/40 transition-colors"
                          >
                            {/* Rank Badge */}
                            <td className="py-3 px-4 text-center">
                              {isTop1 ? (
                                <div className="w-7 h-7 mx-auto rounded-full bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center font-bold text-xs shadow-sm">
                                  🥇
                                </div>
                              ) : isTop2 ? (
                                <div className="w-7 h-7 mx-auto rounded-full bg-slate-200 text-slate-700 border border-slate-300 flex items-center justify-center font-bold text-xs">
                                  🥈
                                </div>
                              ) : isTop3 ? (
                                <div className="w-7 h-7 mx-auto rounded-full bg-amber-700/10 text-amber-800 border border-amber-700/30 flex items-center justify-center font-bold text-xs">
                                  🥉
                                </div>
                              ) : (
                                <span className="font-semibold text-slate-500 text-xs">
                                  #{entry.rank}
                                </span>
                              )}
                            </td>

                            {/* Alumnus Name & Email */}
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-900 text-sm">
                                  {entry.alumniName}
                                </span>
                                {announcedWinner?.alumniId === entry.alumniId && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    🏆 Award Winner
                                  </span>
                                )}
                              </div>
                              <div className="text-slate-400 text-xs">{entry.email}</div>
                            </td>

                            {/* Program & Batch */}
                            <td className="py-3 px-4">
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-xs">
                                {entry.program}
                                {entry.graduationYear
                                  ? ` '${String(entry.graduationYear).slice(-2)}`
                                  : ""}
                              </span>
                            </td>

                            {/* Primary Cell */}
                            <td className="py-3 px-4">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                                <Building2 className="w-3 h-3 text-indigo-500" />
                                {entry.primaryCellName || "General Engagement"}
                              </span>
                            </td>

                            {/* Activities Count */}
                            <td className="py-3 px-4 text-center">
                              <span className="font-semibold text-slate-700">
                                {entry.activitiesCount} sessions
                              </span>
                            </td>

                            {/* Points Badge */}
                            <td className="py-3 px-4 text-center">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs">
                                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                                {entry.totalPoints} pts
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => setSelectedAlumnus(entry)}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 font-medium rounded-lg text-xs transition-colors"
                              >
                                View Breakdown
                              </button>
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
        </main>
      </div>

      {/* Points Breakdown Modal */}
      {selectedAlumnus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                    Rank #{selectedAlumnus.rank}
                  </span>
                  <h3 className="font-bold text-slate-900 text-base">
                    {selectedAlumnus.alumniName}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedAlumnus.program} Class of {selectedAlumnus.graduationYear} •{" "}
                  {selectedAlumnus.email}
                </p>
              </div>
              <button
                onClick={() => setSelectedAlumnus(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between p-4 bg-indigo-50/60 rounded-xl border border-indigo-100">
                <div>
                  <span className="text-xs font-medium text-indigo-700">Total Contribution</span>
                  <div className="text-xl font-bold text-indigo-950 mt-0.5">
                    {selectedAlumnus.totalPoints} Points Awarded
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-white text-indigo-600 rounded-lg shadow-xs border border-indigo-200">
                  {selectedAlumnus.activitiesCount} Verified Sessions
                </span>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Participated Events & Point Allocations
                </h4>

                <div className="space-y-2">
                  {selectedAlumnus.activities && selectedAlumnus.activities.length > 0 ? (
                    selectedAlumnus.activities.map((act: any, i: number) => (
                      <div
                        key={i}
                        className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div className="space-y-1">
                          <div className="font-semibold text-slate-900">{act.activityTitle}</div>
                          <div className="text-slate-500 flex items-center gap-2">
                            <span>Role: {act.role}</span>
                            <span>•</span>
                            <span>{act.cellName}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                            +{act.pointsAwarded} pts
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-slate-400 text-xs">
                      No individual activities recorded yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Ledger verified by IMCC College Administration
              </span>
              <button
                onClick={() => setSelectedAlumnus(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium rounded-lg text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaderboardPage;
