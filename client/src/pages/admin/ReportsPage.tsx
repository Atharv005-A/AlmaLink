import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { reportsApi } from "@/api/reports.api";
import { ReportsCharts } from "@/components/modules/reports/ReportsCharts";
import {
  Users,
  Calendar,
  Award,
  Download,
  CheckCircle2,
  TrendingUp,
  Building,
  FileSpreadsheet,
  Printer,
  RotateCcw,
} from "lucide-react";

export const ReportsPage: React.FC = () => {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [cellId, setCellId] = useState<string>("ALL");
  const [categoryId, setCategoryId] = useState<string>("ALL");
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const queryParams = {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    cellId: cellId !== "ALL" ? Number(cellId) : undefined,
    categoryId: categoryId !== "ALL" ? Number(categoryId) : undefined,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["reports-summary", queryParams],
    queryFn: () => reportsApi.getSummary(queryParams),
  });

  const summary = data?.data;
  const cells = summary?.filterOptions?.cells || [];
  const categories = summary?.filterOptions?.categories || [];

  const handleExport = async (format: "csv" | "excel", type: "alumni" | "activities") => {
    const key = `${type}-${format}`;
    setExportingType(key);
    setExportError(null);
    try {
      const filename =
        type === "alumni"
          ? format === "excel"
            ? "alumni_engagement_report.xls"
            : "alumni_engagement_report.csv"
          : format === "excel"
            ? "activities_report.xls"
            : "activities_report.csv";

      await reportsApi.downloadExport(
        format,
        type === "activities" ? { type, ...queryParams } : { type },
        filename
      );
    } catch {
      setExportError("Failed to export report. Please verify your session and try again.");
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row print:bg-white">
      <div className="print:hidden">
        <AdminSidebar activeNav="reports" />
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="print:hidden">
          <AdminHeader
            breadcrumbs={[
              { label: "Admin", href: "/admin/dashboard" },
              { label: "Engagement Reports" },
            ]}
          />
        </div>

        <main className="flex-1 p-6 sm:p-8 space-y-6 max-w-[1280px] w-full print:p-0">
          {/* Print-only Institutional Header for PDF exports */}
          <div className="hidden print:block border-b-2 border-slate-800 pb-3 mb-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              MES Institute of Management &amp; Career Courses (IMCC), Pune
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              AlmaLink — Institutional Alumni Engagement Report
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Generated on {new Date().toLocaleDateString("en-IN")}
              {startDate || endDate
                ? ` · Range: ${startDate || "Start"} to ${endDate || "Present"}`
                : " · Scope: All-time records"}
            </p>
          </div>

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5 print:hidden">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Institutional Engagement Reports
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Real-time metrics on alumni participation, cell engagement, and NAAC criteria
                readiness.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => handleExport("csv", "alumni")}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs shadow-xs hover:bg-slate-50 transition-all disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span>{exportingType === "alumni-csv" ? "Exporting..." : "Alumni CSV"}</span>
              </button>
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => handleExport("csv", "activities")}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs shadow-xs hover:bg-slate-50 transition-all disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span>
                  {exportingType === "activities-csv" ? "Exporting..." : "Activities CSV"}
                </span>
              </button>
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => handleExport("excel", "activities")}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs shadow-xs hover:bg-slate-50 transition-all disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                <span>
                  {exportingType === "activities-excel" ? "Exporting..." : "Activities Excel"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-iris text-white font-semibold text-xs shadow-xs hover:bg-brand-iris/90 transition-all"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          {exportError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium print:hidden">
              {exportError}
            </div>
          )}

          {/* Report Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3 print:hidden">
            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-600" htmlFor="report-start-date">
                From:
              </label>
              <input
                id="report-start-date"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:border-brand-iris"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-600" htmlFor="report-end-date">
                To:
              </label>
              <input
                id="report-end-date"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:border-brand-iris"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-600" htmlFor="report-cell-filter">
                Cell:
              </label>
              <select
                id="report-cell-filter"
                value={cellId}
                onChange={(e) => setCellId(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:border-brand-iris"
              >
                <option value="ALL">All Cells</option>
                {cells.map((c) => (
                  <option key={c.cellId} value={c.cellId}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-600" htmlFor="report-category-filter">
                Category:
              </label>
              <select
                id="report-category-filter"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:border-brand-iris"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {(startDate || endDate || cellId !== "ALL" || categoryId !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setCellId("ALL");
                  setCategoryId("ALL");
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              Loading report aggregates...
            </div>
          ) : !summary ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500">
              Failed to load engagement report.
            </div>
          ) : (
            <>
              {/* Top Overview Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                    <span>Verified Alumni</span>
                    <Users className="h-4 w-4 text-brand-iris" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {summary.alumni.verified}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    out of {summary.alumni.total} registered ({summary.alumni.pending} pending)
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                    <span>Events Conducted</span>
                    <Calendar className="h-4 w-4 text-blue-500" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {summary.activities.completed}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    of {summary.activities.total} total scheduled
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                    <span>Response Rate</span>
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {summary.activities.acceptanceRate}%
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {summary.activities.acceptedInvitations} accepted of{" "}
                    {summary.activities.totalInvitations} invites
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                    <span>Total Points Awarded</span>
                    <Award className="h-4 w-4 text-amber-500" />
                  </div>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono">
                    {summary.engagement.totalPointsAwarded}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    across {summary.engagement.totalAttendedParticipations} verified sessions
                  </p>
                </div>
              </div>

              {/* Visual Analytics Charts */}
              <ReportsCharts
                cellBreakdown={summary.engagement.cellBreakdown}
                categoryBreakdown={summary.engagement.categoryBreakdown || []}
                programBreakdown={summary.alumni.programBreakdown}
              />

              {/* Cell Breakdown Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Building className="h-4 w-4 text-brand-iris" />
                    <span>Cell-Wise Performance Distribution</span>
                  </h2>

                  <div className="divide-y divide-slate-100">
                    {summary.engagement.cellBreakdown.map((cell) => (
                      <div
                        key={cell.cellId}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{cell.name}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {cell.activityCount} activities · {cell.participationCount} alumni
                            participations
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {cell.pointsAwarded} pts
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Academic Program Breakdown */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-brand-iris" />
                    <span>Academic Program Distribution</span>
                  </h2>

                  <div className="space-y-4">
                    {summary.alumni.programBreakdown.map((p) => {
                      const pct = summary.alumni.total
                        ? Math.round((p.count / summary.alumni.total) * 100)
                        : 0;
                      return (
                        <div key={p.program} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-semibold text-slate-700">
                            <span>{p.program}</span>
                            <span>
                              {p.count} alumni ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-brand-iris rounded-full transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
