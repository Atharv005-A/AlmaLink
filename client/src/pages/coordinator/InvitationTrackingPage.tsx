/**
 * InvitationTrackingPage.tsx
 * -------------------------------------------------
 * Figma Reference: 3314:46042
 * Route: /coordinator/activities/:id/invitations
 *
 * Per-Activity Invitation Tracking Roster:
 *  - Real-time monitoring of alumni responses (Accepted, Sent, Declined)
 *  - Response notes & availability feedback from alumni
 *  - One-click reminder dispatch for pending invitations
 * -------------------------------------------------
 */

import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import {
  Mail,
  MessageSquare,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  BellRing,
  Calendar,
  MapPin,
  UserPlus,
  ExternalLink,
  AlertCircle,
  Loader2,
} from "lucide-react";

import { useActivity, useActivities } from "@/api/activities.api";
import { useActivityInvitations, useSendInvitationReminder } from "@/api/invitations.api";
import { TableSkeleton } from "@/components/ui/skeleton";
import { InvitationStatus, InvitationDTO, ActivityStatus } from "@almalink/shared";
import { cn, getErrorMessage } from "@/lib/utils";

// Format date helper
function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export const InvitationTrackingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: allActivities = [] } = useActivities();
  const activityId = id ? parseInt(id, 10) : allActivities[0]?.activityId || 0;

  // ── Fetch Activity & Invitations ──
  const {
    data: activity,
    isError: isActivityError,
    error: activityError,
  } = useActivity(activityId || undefined);
  const {
    data: invitations = [],
    isLoading,
    isError: isInvitationsError,
    error: invitationsError,
  } = useActivityInvitations(activityId);
  const isInviteEligible =
    !activity ||
    activity.status === ActivityStatus.PUBLISHED ||
    activity.status === ActivityStatus.ONGOING;

  // ── Local Filter & Reminder State ──
  const [filterStatus, setFilterStatus] = useState<InvitationStatus | "ALL">("ALL");
  const [reminderSentMap, setReminderSentMap] = useState<Record<number, boolean>>({});
  const [remindingId, setRemindingId] = useState<number | null>(null);
  const [reminderSuccess, setReminderSuccess] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const { mutate: dispatchReminder } = useSendInvitationReminder();

  // ── Metrics ──
  const totalSent = invitations.length;
  const acceptedCount = invitations.filter((i) => i.status === InvitationStatus.ACCEPTED).length;
  const pendingCount = invitations.filter((i) => i.status === InvitationStatus.SENT).length;
  const declinedCount = invitations.filter((i) => i.status === InvitationStatus.DECLINED).length;
  const responseRate =
    totalSent > 0 ? Math.round(((acceptedCount + declinedCount) / totalSent) * 100) : 0;

  // ── Filtered List ──
  const filteredList = invitations.filter((inv) => {
    if (filterStatus === "ALL") return true;
    return inv.status === filterStatus;
  });

  const handleSendReminder = (invitationId: number) => {
    setReminderError(null);
    setReminderSuccess(null);
    setRemindingId(invitationId);

    dispatchReminder(invitationId, {
      onSuccess: (res) => {
        setRemindingId(null);
        setReminderSentMap((prev) => ({ ...prev, [invitationId]: true }));
        setReminderSuccess(`Reminder sent via email & portal notification to ${res.alumniName}.`);
      },
      onError: (err) => {
        setRemindingId(null);
        setReminderError(getErrorMessage(err, "Failed to dispatch reminder."));
      },
    });
  };

  // Status Badge Configuration
  const getStatusBadge = (status: InvitationStatus) => {
    switch (status) {
      case InvitationStatus.ACCEPTED:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Accepted
          </span>
        );
      case InvitationStatus.DECLINED:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="h-3.5 w-3.5" />
            Declined
          </span>
        );
      case InvitationStatus.SENT:
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="h-3.5 w-3.5" />
            Awaiting Response
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      {/* 1. Left Persistent Sidebar (Figma Frame 3314:45305 & 3314:46042) */}
      <AdminSidebar activeNav="invitations" />

      {/* 2. Right Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            { label: "Workspace", href: "/coordinator/dashboard" },
            { label: "Activities", href: "/coordinator/activities" },
            { label: activity?.title || "Invitations" },
          ]}
        />

        <main className="flex-1 space-y-6 pb-20">
          {/* ── Top Header ─────────────────────────────────────────────────── */}
          <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-iris">
                    {activity?.categoryName ?? "Event"}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-xs font-semibold text-slate-500">
                    Invitation Tracking Roster
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                  {activity?.title ?? "Activity Invitations"}
                </h1>
                {allActivities.length > 1 && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-medium">Select event:</span>
                    <select
                      value={activityId}
                      onChange={(e) =>
                        navigate(`/coordinator/activities/${e.target.value}/invitations`)
                      }
                      className="text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-iris/20 cursor-pointer transition-colors"
                    >
                      {allActivities.map((a) => (
                        <option key={a.activityId} value={a.activityId}>
                          {a.title} ({a.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (!activityId || !isInviteEligible) return;
                    navigate(`/coordinator/activities/${activityId}/invite?from=invitations`, {
                      state: { from: "invitations" },
                    });
                  }}
                  disabled={!activityId || !isInviteEligible}
                  title={
                    !isInviteEligible
                      ? `Invitations can only be dispatched when event is Published or Ongoing (current: ${activity?.status})`
                      : "Find & Invite Alumni"
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-iris text-white text-xs sm:text-sm font-semibold hover:bg-brand-iris/90 shadow-sm shadow-brand-iris/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <UserPlus className="h-4 w-4" />
                  Invite More Alumni
                </button>
              </div>
            </div>

            {/* Event Quick Logistics */}
            {activity && (
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <span className="flex items-center gap-1.5 font-medium text-slate-700">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {formatDate(activity.startAt)}
                </span>
                <span className="flex items-center gap-1.5 text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {activity.venue}
                </span>
                {activity.meetingLink && (
                  <a
                    href={activity.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-brand-iris hover:underline font-medium"
                  >
                    Virtual Link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* ── Main Container ─────────────────────────────────────────────────── */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {(isActivityError || isInvitationsError) && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2"
              >
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  {getErrorMessage(
                    activityError || invitationsError,
                    "Failed to load activity invitation roster. Please refresh the page."
                  )}
                </span>
              </div>
            )}

            {reminderSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{reminderSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReminderSuccess(null)}
                  className="font-semibold text-emerald-700 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {reminderError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>{reminderError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReminderError(null)}
                  className="font-semibold text-rose-700 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* ── Summary Metric Cards ────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-sm">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs font-bold uppercase tracking-wider">Total Sent</span>
                  <Users className="h-4 w-4" />
                </div>
                <p className="text-2xl font-bold text-slate-900">{totalSent}</p>
                <p className="text-xs text-slate-500">Invited across all channels</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-sm">
                <div className="flex items-center justify-between text-emerald-600">
                  <span className="text-xs font-bold uppercase tracking-wider">Confirmed</span>
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <p className="text-2xl font-bold text-emerald-700">{acceptedCount}</p>
                <p className="text-xs text-emerald-600 font-medium">Alumni attending</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-sm">
                <div className="flex items-center justify-between text-amber-600">
                  <span className="text-xs font-bold uppercase tracking-wider">Awaiting</span>
                  <Clock className="h-4 w-4" />
                </div>
                <p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
                <p className="text-xs text-amber-600 font-medium">Responses pending</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-sm">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs font-bold uppercase tracking-wider">Response Rate</span>
                  <span className="text-xs font-bold text-brand-iris">{responseRate}%</span>
                </div>
                <p className="text-2xl font-bold text-slate-900">
                  {acceptedCount + declinedCount}/{totalSent}
                </p>
                <p className="text-xs text-slate-500">
                  {declinedCount > 0 ? `${declinedCount} declined` : "High response engagement"}
                </p>
              </div>
            </div>

            {/* ── Filter Tabs ─────────────────────────────────────────────────── */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              {[
                { label: "All Invitations", value: "ALL", count: totalSent },
                {
                  label: "Confirmed (Accepted)",
                  value: InvitationStatus.ACCEPTED,
                  count: acceptedCount,
                },
                { label: "Awaiting Response", value: InvitationStatus.SENT, count: pendingCount },
                { label: "Declined", value: InvitationStatus.DECLINED, count: declinedCount },
              ].map((tab) => (
                <button
                  key={tab.label}
                  onClick={() => setFilterStatus(tab.value as any)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors",
                    filterStatus === tab.value
                      ? "bg-brand-iris text-white shadow-sm"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] font-bold",
                      filterStatus === tab.value
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Loading Skeleton */}
            {isLoading && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <TableSkeleton
                  rows={5}
                  columns={6}
                  showAvatar={false}
                  label="Loading invitation roster"
                />
              </div>
            )}

            {/* ── MOBILE: Invitation Card List (< 768px) ───────────────────────── */}
            {!isLoading && filteredList.length > 0 && (
              <div className="md:hidden space-y-3">
                {filteredList.map((invitation: InvitationDTO) => {
                  const reminderSent = reminderSentMap[invitation.invitationId];

                  return (
                    <div
                      key={invitation.invitationId}
                      className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {invitation.alumniName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {invitation.alumniEmail}
                          </p>
                        </div>
                        {getStatusBadge(invitation.status)}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1 border-t border-slate-100">
                        <span className="font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                          {invitation.expectedRole}
                        </span>
                        <span className="text-slate-500">Sent {formatDate(invitation.sentAt)}</span>
                      </div>

                      {invitation.responseNote && (
                        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-100 rounded-lg p-2 italic">
                          "{invitation.responseNote}"
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1.5">
                          {invitation.sentViaEmail && (
                            <span
                              title="Sent via Email (Brevo)"
                              className="p-1 rounded bg-brand-iris/10 text-brand-iris"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {invitation.sentViaWhatsapp && (
                            <span
                              title="Sent via WhatsApp"
                              className="p-1 rounded bg-emerald-50 text-emerald-600"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>

                        {invitation.status === InvitationStatus.SENT && (
                          <button
                            onClick={() => handleSendReminder(invitation.invitationId)}
                            disabled={reminderSent || remindingId === invitation.invitationId}
                            className={cn(
                              "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                              reminderSent || remindingId === invitation.invitationId
                                ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                : "bg-brand-iris/10 text-brand-iris hover:bg-brand-iris hover:text-white"
                            )}
                          >
                            {remindingId === invitation.invitationId ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <BellRing className="h-3 w-3" />
                            )}
                            {remindingId === invitation.invitationId
                              ? "Sending..."
                              : reminderSent
                                ? "Reminder Sent"
                                : "Send Reminder"}
                          </button>
                        )}
                        {invitation.status === InvitationStatus.ACCEPTED && (
                          <span className="text-xs font-semibold text-emerald-600">
                            Ready for Event
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── Roster Table (Desktop) ───────────────────────────────────────── */}
            {!isLoading && filteredList.length > 0 && (
              <div
                role="region"
                aria-label="Invitation tracking roster"
                className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm"
              >
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">
                        Alumnus
                      </th>
                      <th scope="col" className="px-5 py-3.5">
                        Expected Role
                      </th>
                      <th scope="col" className="px-5 py-3.5">
                        Channels
                      </th>
                      <th scope="col" className="px-5 py-3.5">
                        Sent Date
                      </th>
                      <th scope="col" className="px-5 py-3.5">
                        Status
                      </th>
                      <th scope="col" className="px-5 py-3.5">
                        Response Note
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredList.map((invitation: InvitationDTO) => {
                      const reminderSent = reminderSentMap[invitation.invitationId];

                      return (
                        <tr
                          key={invitation.invitationId}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          {/* Alumnus Name & Email */}
                          <td className="px-5 py-4">
                            <p className="font-bold text-slate-900">{invitation.alumniName}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {invitation.alumniEmail}
                            </p>
                          </td>

                          {/* Expected Role */}
                          <td className="px-5 py-4">
                            <span className="text-xs font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                              {invitation.expectedRole}
                            </span>
                          </td>

                          {/* Channels */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5">
                              {invitation.sentViaEmail && (
                                <span
                                  title="Sent via Email (Brevo)"
                                  className="p-1 rounded bg-brand-iris/10 text-brand-iris"
                                >
                                  <Mail className="h-3.5 w-3.5" />
                                </span>
                              )}
                              {invitation.sentViaWhatsapp && (
                                <span
                                  title="Sent via WhatsApp"
                                  className="p-1 rounded bg-emerald-50 text-emerald-600"
                                >
                                  <MessageSquare className="h-3.5 w-3.5" />
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Sent Date */}
                          <td className="px-5 py-4 text-xs text-slate-600 font-medium">
                            {formatDate(invitation.sentAt)}
                          </td>

                          {/* Status */}
                          <td className="px-5 py-4">{getStatusBadge(invitation.status)}</td>

                          {/* Response Note */}
                          <td className="px-5 py-4 max-w-[220px]">
                            {invitation.responseNote ? (
                              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-100 rounded-lg p-2 italic line-clamp-2">
                                "{invitation.responseNote}"
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">No notes yet</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-4 text-right">
                            {invitation.status === InvitationStatus.SENT && (
                              <button
                                onClick={() => handleSendReminder(invitation.invitationId)}
                                disabled={reminderSent || remindingId === invitation.invitationId}
                                className={cn(
                                  "inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                                  reminderSent || remindingId === invitation.invitationId
                                    ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                    : "bg-brand-iris/10 text-brand-iris hover:bg-brand-iris hover:text-white"
                                )}
                              >
                                {remindingId === invitation.invitationId ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <BellRing className="h-3 w-3" />
                                )}
                                {remindingId === invitation.invitationId
                                  ? "Sending..."
                                  : reminderSent
                                    ? "Reminder Sent"
                                    : "Send Reminder"}
                              </button>
                            )}
                            {invitation.status === InvitationStatus.ACCEPTED && (
                              <span className="text-xs font-semibold text-emerald-600">
                                Ready for Event
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Empty Roster State */}
            {!isLoading && filteredList.length === 0 && (
              <div className="py-16 text-center bg-white rounded-2xl border border-slate-200 p-8 space-y-3">
                <Users className="h-8 w-8 text-slate-300 mx-auto" />
                <h4 className="text-base font-bold text-slate-800">
                  No invitations matching this filter
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Start by dispatching invitations from the Find & Invite screen.
                </p>
                <button
                  onClick={() =>
                    navigate(
                      activityId
                        ? `/coordinator/activities/${activityId}/invite?from=invitations`
                        : "/coordinator/activities/create",
                      activityId ? { state: { from: "invitations" } } : undefined
                    )
                  }
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-iris text-white text-xs font-semibold hover:bg-brand-iris/90"
                >
                  <UserPlus className="h-4 w-4" />
                  {activityId ? "Find & Invite Alumni" : "Create Event First"}
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
