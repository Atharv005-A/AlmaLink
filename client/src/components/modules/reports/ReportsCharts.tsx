import React from "react";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import type { EngagementSummary } from "@/api/reports.api";

interface ReportsChartsProps {
  cellBreakdown: EngagementSummary["engagement"]["cellBreakdown"];
  categoryBreakdown: NonNullable<EngagementSummary["engagement"]["categoryBreakdown"]>;
  programBreakdown: EngagementSummary["alumni"]["programBreakdown"];
}

const CHART_COLORS = ["#5D5FEF", "#10B981", "#F59E0B", "#EC4899", "#06B6D4", "#8B5CF6"];

export const ReportsCharts: React.FC<ReportsChartsProps> = ({
  cellBreakdown,
  categoryBreakdown,
  programBreakdown,
}) => {
  const maxBarValue = Math.max(
    1,
    ...cellBreakdown.flatMap((c) => [c.activityCount, c.participationCount])
  );

  // Use activity category distribution when available; otherwise fall back to academic program distribution
  const donutItems =
    categoryBreakdown.length > 0
      ? categoryBreakdown.map((c) => ({
          label: c.name,
          value: c.participationCount > 0 ? c.participationCount : c.activityCount,
          sublabel: `${c.activityCount} activities · ${c.participationCount} participations`,
        }))
      : programBreakdown.map((p) => ({
          label: p.program,
          value: p.count,
          sublabel: `${p.count} alumni`,
        }));

  const donutTotal = donutItems.reduce((sum, item) => sum + item.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Bar Chart: Cell-wise Activities vs Alumni Participations */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand-iris" />
            <span>Cell Engagement Bar Chart</span>
          </h2>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-brand-iris inline-block" />
              Activities
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500 inline-block" />
              Participations
            </span>
          </div>
        </div>

        {cellBreakdown.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-xs text-slate-400">
            No cell engagement records match the selected filters.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-52 flex items-end justify-around gap-3 border-b border-slate-200 pb-2 px-2">
              {cellBreakdown.map((cell) => {
                const activityHeight = Math.max(
                  cell.activityCount > 0 ? 12 : 4,
                  Math.round((cell.activityCount / maxBarValue) * 145)
                );
                const participationHeight = Math.max(
                  cell.participationCount > 0 ? 12 : 4,
                  Math.round((cell.participationCount / maxBarValue) * 145)
                );

                return (
                  <div
                    key={cell.cellId}
                    className="flex-1 max-w-[90px] flex flex-col items-center gap-2"
                  >
                    <div className="flex items-end gap-1.5 h-[160px]">
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-500">
                          {cell.activityCount}
                        </span>
                        <div
                          title={`${cell.name}: ${cell.activityCount} activities`}
                          className="w-5 sm:w-6 rounded-t-md bg-brand-iris transition-all duration-300"
                          style={{ height: `${activityHeight}px` }}
                        />
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-500">
                          {cell.participationCount}
                        </span>
                        <div
                          title={`${cell.name}: ${cell.participationCount} participations`}
                          className="w-5 sm:w-6 rounded-t-md bg-emerald-500 transition-all duration-300"
                          style={{ height: `${participationHeight}px` }}
                        />
                      </div>
                    </div>
                    <span
                      title={cell.name}
                      className="text-[11px] font-semibold text-slate-600 text-center truncate w-full"
                    >
                      {cell.code || cell.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Donut Chart: Activity Category / Program Distribution */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
          <PieChartIcon className="h-4 w-4 text-brand-iris" />
          <span>
            {categoryBreakdown.length > 0
              ? "Activity Category Distribution"
              : "Alumni Program Distribution"}
          </span>
        </h2>

        {donutTotal === 0 ? (
          <div className="h-52 flex items-center justify-center text-xs text-slate-400">
            No distribution data available for the selected filter scope.
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="18" />
                {donutItems.map((item, idx) => {
                  const pct = item.value / donutTotal;
                  const dashLength = pct * circumference;
                  const dashOffset = -runningOffset;
                  runningOffset += dashLength;
                  const color = CHART_COLORS[idx % CHART_COLORS.length];

                  return (
                    <circle
                      key={item.label}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke={color}
                      strokeWidth="18"
                      strokeDasharray={`${dashLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold font-mono text-slate-900">{donutTotal}</span>
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">
                  Total
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {donutItems.map((item, idx) => {
                const pct = Math.round((item.value / donutTotal) * 100);
                const color = CHART_COLORS[idx % CHART_COLORS.length];
                return (
                  <div key={item.label} className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-semibold text-slate-700 truncate">{item.label}</span>
                    </div>
                    <span className="font-mono text-slate-500 shrink-0">
                      {item.value} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
