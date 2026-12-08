import React, { useState, useMemo, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  useDeleteNotifications,
  NotificationItem,
} from "@/api/notifications.api";
import {
  formatRelativeTime,
  getErrorMessage,
  getNotificationDateGroup,
  NotificationDateGroup,
} from "@/lib/utils";
import { NotificationsSkeleton } from "@/components/ui/skeleton";
import {
  CheckCheck,
  Clock,
  CheckCircle2,
  Info,
  AlertTriangle,
  Trash2,
  AlertCircle,
} from "lucide-react";

interface NotificationFeedProps {
  title: string;
  subtitle: string;
}

const GROUP_ORDER: NotificationDateGroup[] = ["Today", "Yesterday", "Earlier"];

export const NotificationFeed: React.FC<NotificationFeedProps> = ({ title, subtitle }) => {
  const [filterMode, setFilterMode] = useState<"ALL" | "UNREAD">("ALL");
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useNotifications();
  const markAllMutation = useMarkAllNotificationsRead();
  const markReadMutation = useMarkNotificationRead();
  const deleteMutation = useDeleteNotifications();

  const notifications = data?.data || [];
  const unreadCount = data?.unreadCount || 0;

  const filtered = useMemo(() => {
    if (filterMode === "UNREAD") {
      return notifications.filter((n) => !n.isRead);
    }
    return notifications;
  }, [notifications, filterMode]);

  const grouped = useMemo(() => {
    const groups: Record<NotificationDateGroup, NotificationItem[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const item of filtered) {
      groups[getNotificationDateGroup(item.createdAt)].push(item);
    }
    return groups;
  }, [filtered]);

  const filteredIds = useMemo(() => filtered.map((n) => n.notificationId), [filtered]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedVisibleCount = useMemo(
    () => filteredIds.filter((id) => selectedIdSet.has(id)).length,
    [filteredIds, selectedIdSet]
  );
  const allSelected = filteredIds.length > 0 && selectedVisibleCount === filteredIds.length;
  const someSelected = selectedVisibleCount > 0 && !allSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredIds);
    }
  };

  const toggleSelectOne = (notificationId: number) => {
    setSelectedIds((prev) =>
      prev.includes(notificationId)
        ? prev.filter((id) => id !== notificationId)
        : [...prev, notificationId]
    );
  };

  const exitDeleteMode = () => {
    setIsDeleteMode(false);
    setSelectedIds([]);
    setDeleteError(null);
  };

  const handleDeleteSelected = async () => {
    const idsToDelete = filteredIds.filter((id) => selectedIdSet.has(id));
    if (idsToDelete.length === 0) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(idsToDelete);
      exitDeleteMode();
    } catch (err: unknown) {
      setDeleteError(getErrorMessage(err, "Failed to delete selected notifications."));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          {/* All vs Unread toggle */}
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setFilterMode("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                filterMode === "ALL"
                  ? "bg-brand-iris text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("UNREAD")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                filterMode === "UNREAD"
                  ? "bg-brand-iris text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && !isDeleteMode && (
            <button
              type="button"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs shadow-xs hover:bg-slate-50 transition-all disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4 text-brand-iris" />
              <span>Mark all as read</span>
            </button>
          )}

          {filtered.length > 0 && !isDeleteMode && (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setSelectedIds([]);
                setIsDeleteMode(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-rose-600 font-semibold text-xs shadow-xs hover:bg-rose-50 hover:border-rose-200 transition-all"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {/* Delete Selection Action Bar */}
      {isDeleteMode && filtered.length > 0 && (
        <div className="p-3.5 sm:px-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <input
              ref={selectAllRef}
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              className="h-4 w-4 rounded border-slate-300 text-brand-iris focus:ring-brand-iris"
            />
            <span>Select all</span>
            <span className="text-slate-400 font-normal">
              ({selectedVisibleCount} of {filtered.length} selected)
            </span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exitDeleteMode}
              disabled={deleteMutation.isPending}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              disabled={selectedVisibleCount === 0 || deleteMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {deleteMutation.isPending
                  ? "Deleting..."
                  : `Delete selected (${selectedVisibleCount})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {deleteError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{deleteError}</span>
          </div>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            className="font-semibold text-rose-700 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Grouped Notifications Card */}
      {isLoading ? (
        <NotificationsSkeleton label="Loading notifications" />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center text-slate-500">
          <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-500/80 mb-2" />
          <p className="font-semibold text-slate-800">You&apos;re all caught up!</p>
          <p className="text-xs text-slate-400 mt-1">
            {filterMode === "UNREAD"
              ? "You have no unread notifications."
              : "No notifications received yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {GROUP_ORDER.map((groupName) => {
            const items = grouped[groupName];
            if (items.length === 0) return null;

            return (
              <div
                key={groupName}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
              >
                <div className="px-5 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {groupName}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {items.length} {items.length === 1 ? "alert" : "alerts"}
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {items.map((n) => (
                    <div
                      key={n.notificationId}
                      className={`p-4 sm:p-5 flex items-start gap-4 transition-colors ${
                        n.isRead ? "bg-white" : "bg-brand-iris/[0.03]"
                      }`}
                    >
                      {isDeleteMode && (
                        <div className="pt-1.5 shrink-0">
                          <input
                            type="checkbox"
                            checked={selectedIdSet.has(n.notificationId)}
                            onChange={() => toggleSelectOne(n.notificationId)}
                            aria-label={`Select notification: ${n.title}`}
                            className="h-4 w-4 rounded border-slate-300 text-brand-iris focus:ring-brand-iris cursor-pointer"
                          />
                        </div>
                      )}

                      <div className="mt-0.5 shrink-0">
                        {n.type === "WARNING" ? (
                          <div className="h-8 w-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                            <AlertTriangle className="h-4 w-4" />
                          </div>
                        ) : n.type === "SUCCESS" ? (
                          <div className="h-8 w-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 className="h-4 w-4" />
                          </div>
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-brand-iris/10 text-brand-iris flex items-center justify-center">
                            <Info className="h-4 w-4" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {!n.isRead && (
                              <span className="h-2 w-2 rounded-full bg-brand-iris shrink-0" />
                            )}
                            <p
                              className={`text-sm truncate ${
                                n.isRead ? "font-medium text-slate-700" : "font-bold text-slate-900"
                              }`}
                            >
                              {n.title}
                            </p>
                          </div>
                          <div
                            className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0"
                            title={new Date(n.createdAt).toLocaleString("en-IN")}
                          >
                            <Clock className="h-3 w-3" />
                            <span>{formatRelativeTime(n.createdAt)}</span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">{n.message}</p>

                        <div className="mt-2.5 flex items-center gap-3">
                          {n.link && (
                            <Link
                              to={n.link}
                              onClick={() => {
                                if (!n.isRead) markReadMutation.mutate(n.notificationId);
                              }}
                              className="text-xs font-semibold text-brand-iris hover:underline"
                            >
                              View details →
                            </Link>
                          )}
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => markReadMutation.mutate(n.notificationId)}
                              className="text-[11px] font-medium text-slate-400 hover:text-slate-600"
                            >
                              Mark as read
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NotificationFeed;
