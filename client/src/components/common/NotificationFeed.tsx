import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  NotificationItem,
} from "@/api/notifications.api";
import { formatRelativeTime, getNotificationDateGroup, NotificationDateGroup } from "@/lib/utils";
import { CheckCheck, Clock, CheckCircle2, Info, AlertTriangle } from "lucide-react";

interface NotificationFeedProps {
  title: string;
  subtitle: string;
}

const GROUP_ORDER: NotificationDateGroup[] = ["Today", "Yesterday", "Earlier"];

export const NotificationFeed: React.FC<NotificationFeedProps> = ({ title, subtitle }) => {
  const [filterMode, setFilterMode] = useState<"ALL" | "UNREAD">("ALL");

  const { data, isLoading } = useNotifications();
  const markAllMutation = useMarkAllNotificationsRead();
  const markReadMutation = useMarkNotificationRead();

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

          {unreadCount > 0 && (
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
        </div>
      </div>

      {/* Grouped Notifications Card */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center text-slate-400 text-sm">
          Loading notifications...
        </div>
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
