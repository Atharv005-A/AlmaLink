import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, Info, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from "@/api/notifications.api";
import { formatRelativeTime } from "@/lib/utils";

interface NotificationBellProps {
  viewAllHref: string;
  variant?: "admin" | "alumni";
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  viewAllHref,
  variant = "admin",
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data } = useNotifications();
  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  const notifications = data?.data || [];
  const unreadCount = data?.unreadCount || 0;
  const previewItems = notifications.slice(0, 5);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  const buttonClass =
    variant === "admin"
      ? "h-9 w-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#B8BFD1] hover:text-white hover:bg-white/10 transition-colors relative"
      : "text-slate-400 hover:text-white transition-colors relative p-1.5 rounded-lg hover:bg-white/10";

  const renderTypeIcon = (type: string) => {
    if (type === "SUCCESS") return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />;
    if (type === "WARNING") return <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />;
    return <Info className="h-3.5 w-3.5 text-brand-iris" />;
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Notifications"
        aria-label="Notifications"
        className={buttonClass}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-brand-iris text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100 text-slate-900">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-brand-iris/10 text-brand-iris text-[10px] font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                disabled={markAllMutation.isPending}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-iris hover:underline disabled:opacity-50"
              >
                <CheckCheck className="h-3 w-3" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {previewItems.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-500">
                <CheckCircle2 className="h-6 w-6 mx-auto text-emerald-500/80 mb-1.5" />
                <p className="text-xs font-semibold text-slate-700">You&apos;re all caught up</p>
                <p className="text-[11px] text-slate-400 mt-0.5">No recent alerts right now.</p>
              </div>
            ) : (
              previewItems.map((n) => (
                <div
                  key={n.notificationId}
                  onClick={() => {
                    if (!n.isRead) markReadMutation.mutate(n.notificationId);
                  }}
                  className={`px-4 py-3 flex items-start gap-2.5 cursor-pointer hover:bg-slate-50 transition-colors ${
                    n.isRead ? "bg-white" : "bg-brand-iris/[0.03]"
                  }`}
                >
                  <div className="mt-0.5 shrink-0">{renderTypeIcon(n.type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-xs truncate ${
                          n.isRead ? "font-medium text-slate-700" : "font-bold text-slate-900"
                        }`}
                      >
                        {n.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{n.message}</p>
                    {n.link && (
                      <Link
                        to={n.link}
                        onClick={() => setOpen(false)}
                        className="inline-block mt-1 text-[11px] font-semibold text-brand-iris hover:underline"
                      >
                        Open →
                      </Link>
                    )}
                  </div>
                  {!n.isRead && (
                    <span className="h-2 w-2 rounded-full bg-brand-iris shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>

          <Link
            to={viewAllHref}
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 border-t border-slate-100 bg-slate-50/70 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
          >
            <span>View all notifications</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
