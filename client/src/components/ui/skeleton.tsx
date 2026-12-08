import React from "react";
import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: "sm" | "md" | "lg" | "xl" | "full";
}

const ROUNDED_CLASS: Record<NonNullable<SkeletonProps["rounded"]>, string> = {
  sm: "rounded",
  md: "rounded-md",
  lg: "rounded-xl",
  xl: "rounded-2xl",
  full: "rounded-full",
};

/**
 * Single shimmering skeleton block that honors reduced-motion and forced-colors preferences.
 */
export const Skeleton: React.FC<SkeletonProps> = ({ className, rounded = "md", ...props }) => (
  <div
    className={cn("skeleton-shimmer", ROUNDED_CLASS[rounded], className)}
    aria-hidden="true"
    {...props}
  />
);

interface StatusWrapperProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

const BusySkeletonRegion: React.FC<StatusWrapperProps> = ({ label, children, className }) => (
  <div className={cn("skeleton-surface", className)}>
    <span className="sr-only" role="status">
      {label}
    </span>
    <div aria-busy="true" aria-hidden="true">
      {children}
    </div>
  </div>
);

/**
 * Responsive skeleton placeholder mirroring desktop data rows and < 768px mobile cards.
 */
export const TableSkeleton: React.FC<{
  rows?: number;
  columns?: number;
  showAvatar?: boolean;
  label?: string;
}> = ({ rows = 5, columns = 5, showAvatar = true, label = "Loading table records" }) => {
  const rowIndices = Array.from({ length: rows }, (_, i) => i);
  const extraColumns = Array.from({ length: Math.max(1, columns - 2) }, (_, i) => i);

  return (
    <BusySkeletonRegion label={label}>
      {/* Mobile card placeholders */}
      <div className="md:hidden divide-y divide-slate-100">
        {rowIndices.map((idx) => (
          <div key={idx} className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {showAvatar && <Skeleton rounded="full" className="h-9 w-9 shrink-0" />}
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-3.5 w-36 max-w-full" />
                  <Skeleton className="h-2.5 w-48 max-w-full" />
                </div>
              </div>
              <Skeleton rounded="full" className="h-6 w-20 shrink-0" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton rounded="lg" className="h-7 w-20" />
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table row placeholders */}
      <div className="hidden md:block p-5 space-y-3">
        {rowIndices.map((idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 py-3 px-4 rounded-xl bg-slate-50/70"
          >
            <div className="flex items-center gap-3 min-w-[200px]">
              {showAvatar && <Skeleton rounded="full" className="h-9 w-9 shrink-0" />}
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2.5 w-44" />
              </div>
            </div>
            {extraColumns.map((colIdx) => (
              <Skeleton key={colIdx} className={cn("h-3", colIdx % 2 === 0 ? "w-24" : "w-16")} />
            ))}
            <Skeleton rounded="full" className="h-6 w-24 shrink-0" />
          </div>
        ))}
      </div>
    </BusySkeletonRegion>
  );
};

/**
 * Grid of shimmering KPI metric cards.
 */
export const MetricCardsSkeleton: React.FC<{
  count?: number;
  columnsClassName?: string;
  label?: string;
}> = ({
  count = 4,
  columnsClassName = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  label = "Loading metrics",
}) => (
  <BusySkeletonRegion label={label}>
    <div className={cn("grid gap-4", columnsClassName)}>
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton rounded="full" className="h-4 w-4" />
          </div>
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
    </div>
  </BusySkeletonRegion>
);

/**
 * Shimmer skeleton for profile and review detail layouts (hero + 2-column grid).
 */
export const ProfileDetailSkeleton: React.FC<{ label?: string }> = ({
  label = "Loading profile details",
}) => (
  <BusySkeletonRegion label={label} className="space-y-6">
    <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="flex items-center gap-4">
        <Skeleton rounded="xl" className="h-16 w-16 shrink-0" />
        <div className="space-y-2.5">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-3.5 w-64" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton rounded="lg" className="h-9 w-24" />
        <Skeleton rounded="lg" className="h-9 w-28" />
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="space-y-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/4" />
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 w-36" />
          <div className="flex gap-2 pt-1">
            <Skeleton rounded="md" className="h-6 w-16" />
            <Skeleton rounded="md" className="h-6 w-20" />
            <Skeleton rounded="md" className="h-6 w-14" />
          </div>
        </div>
      </div>

      <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-24" />
        </div>
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between gap-4"
          >
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-56 max-w-full" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton rounded="lg" className="h-7 w-16 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  </BusySkeletonRegion>
);

/**
 * Shimmer skeleton matching grouped notification feed cards.
 */
export const NotificationsSkeleton: React.FC<{ groups?: number; label?: string }> = ({
  groups = 2,
  label = "Loading notifications",
}) => (
  <BusySkeletonRegion label={label} className="space-y-5">
    {Array.from({ length: groups }, (_, gIdx) => (
      <div
        key={gIdx}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-14" />
        </div>
        <div className="divide-y divide-slate-100">
          {[0, 1, 2].map((rIdx) => (
            <div key={rIdx} className="px-5 py-4 flex items-start gap-3.5">
              <Skeleton rounded="xl" className="h-9 w-9 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-56 max-w-full" />
                  <Skeleton className="h-3 w-16 shrink-0" />
                </div>
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    ))}
  </BusySkeletonRegion>
);

/**
 * Shimmer skeleton matching engagement reports overview metrics and chart panels.
 */
export const ReportsSkeleton: React.FC = () => (
  <div className="space-y-6">
    <MetricCardsSkeleton count={4} label="Loading report metrics" />
    <BusySkeletonRegion
      label="Loading report charts"
      className="grid grid-cols-1 lg:grid-cols-2 gap-6"
    >
      {[0, 1].map((idx) => (
        <div
          key={idx}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
        >
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-64" />
          </div>
          <div className="space-y-3 pt-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      ))}
    </BusySkeletonRegion>
  </div>
);
