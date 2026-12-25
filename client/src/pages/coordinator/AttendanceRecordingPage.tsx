/**
 * AttendanceRecordingPage.tsx
 * -------------------------------------------------
 * Figma Reference: 3314:46261
 * Routes: /coordinator/activities/:id/participation, /coordinator/participation
 *
 * Module 6: Attendance Recording & Contribution Points Engine
 *  - Post-event attendance roster of alumni who accepted the invitation
 *  - Toggle Attendance (Attended / Absent)
 *  - Role confirmation & supporting evidence URL
 *  - Immutable points ledger recording & visual feedback
 * -------------------------------------------------
 */

import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  Users,
  Calendar,
  MapPin,
  ExternalLink,
  Upload,
  Loader2,
  Sparkles,
  Search,
  FileCheck2,
  AlertCircle,
  UserPlus,
  X,
} from "lucide-react";

import { useQuery } from "@tanstack/react-query";
import { useActivity, useActivities } from "@/api/activities.api";
import { useActivityInvitations } from "@/api/invitations.api";
import {
  useActivityParticipations,
  useDualSignOffThreshold,
  useRecordAttendance,
} from "@/api/participations.api";
import { alumniDirectoryApi, AlumniListItem } from "@/api/alumni-directory.api";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { TableSkeleton } from "@/components/ui/skeleton";
import { InvitationStatus } from "@almalink/shared";
import { cn, getErrorMessage } from "@/lib/utils";

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export const AttendanceRecordingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: allActivities = [] } = useActivities();
  const activityId = id ? parseInt(id, 10) : allActivities[0]?.activityId || 0;

  // ── Fetch Activity, Invitations & Participations ──
  const {
    data: activity,
    isError: isActivityError,
    error: activityError,
  } = useActivity(activityId || undefined);
  const {
    data: invitations = [],
    isLoading: loadingInvitations,
    isError: isInvitationsError,
    error: invitationsError,
  } = useActivityInvitations(activityId);
  const {
    data: participations = [],
    isLoading: loadingParticipations,
    isError: isParticipationsError,
    error: participationsError,
  } = useActivityParticipations(activityId);

  const { mutate: recordAttendance, isPending: isSubmitting } = useRecordAttendance();
  const { data: thresholdConfig } = useDualSignOffThreshold();
  const dualSignOffThreshold = thresholdConfig?.thresholdPoints ?? 25;

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // ── Local Modal State ──
  const [activeModal, setActiveModal] = useState<{
    alumniId: number;
    alumniName: string;
    invitationId?: number;
    initialRole: string;
    initialAttended: boolean;
    initialPoints: number;
    initialEvidenceUrl?: string;
  } | null>(null);

  const [attendedVal, setAttendedVal] = useState<boolean>(true);
  const [roleVal, setRoleVal] = useState<string>("");
  const [pointsVal, setPointsVal] = useState<number>(15);
  const [evidenceUrlVal, setEvidenceUrlVal] = useState<string>("");

  // Search filter
  const [searchQuery, setSearchQuery] = useState("");
  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);
  const [walkInSearch, setWalkInSearch] = useState("");

  const {
    data: verifiedAlumniResponse,
    isLoading: loadingWalkInDirectory,
    isError: walkInDirectoryError,
  } = useQuery({
    queryKey: ["verified-alumni-walkin", walkInSearch],
    queryFn: () =>
      alumniDirectoryApi.getAlumniList({
        status: "VERIFIED",
        limit: 50,
        search: walkInSearch.trim() || undefined,
      }),
    enabled: isWalkInModalOpen,
  });

  // Filter confirmed invitees (who RSVP'd ACCEPTED) + existing participations
  const confirmedInvitees = invitations.filter((inv) => inv.status === InvitationStatus.ACCEPTED);

  // Map participation by alumniId for quick lookup
  const participationMap = new Map(participations.map((p) => [p.alumniId, p]));

  // Combine confirmed invitees with any manually recorded participations
  const confirmedRoster = confirmedInvitees.map((inv) => {
    const existing = participationMap.get(inv.alumniId);
    const alumniName = inv.alumniName || `Alumnus #${inv.alumniId}`;
    return {
      alumniId: inv.alumniId,
      alumniName,
      alumniEmail: inv.alumniEmail,
      invitationId: inv.invitationId,
      role: existing?.role || inv.expectedRole || "Guest Speaker",
      attended: existing ? existing.attended : false,
      pointsAwarded: existing ? existing.pointsAwarded : activity?.pointsWeight || 15,
      evidenceUrl: existing?.evidenceUrl || "",
      completionStatus: existing?.completionStatus ?? null,
      isRecorded: !!existing,
      verifiedAt: existing?.verifiedAt,
    };
  });

  const confirmedIds = new Set(confirmedRoster.map((r) => r.alumniId));
  const extraParticipations = participations
    .filter((p) => !confirmedIds.has(p.alumniId))
    .map((p) => ({
      alumniId: p.alumniId,
      alumniName: p.alumniName || `Alumnus #${p.alumniId}`,
      alumniEmail: undefined,
      invitationId: p.invitationId || undefined,
      role: p.role,
      attended: p.attended,
      pointsAwarded: p.pointsAwarded,
      evidenceUrl: p.evidenceUrl || "",
      completionStatus: p.completionStatus ?? null,
      isRecorded: true,
      verifiedAt: p.verifiedAt,
    }));

  const rosterItems = [...confirmedRoster, ...extraParticipations];

  const filteredRoster = rosterItems.filter(
    (item) =>
      item.alumniName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Metrics
  const totalEligible = rosterItems.length;
  const verifiedAttendedCount = rosterItems.filter(
    (r) => r.isRecorded && r.attended && r.completionStatus !== "REJECTED"
  ).length;
  const totalPointsAwarded = rosterItems.reduce(
    (sum, r) =>
      sum + (r.isRecorded && r.attended && r.completionStatus !== "REJECTED" ? r.pointsAwarded : 0),
    0
  );

  const handleOpenAttendanceModal = (item: (typeof rosterItems)[0]) => {
    setSaveError(null);
    setActiveModal({
      alumniId: item.alumniId,
      alumniName: item.alumniName,
      invitationId: item.invitationId,
      initialRole: item.role,
      initialAttended: item.isRecorded ? item.attended : true,
      initialPoints: item.pointsAwarded,
      initialEvidenceUrl: item.evidenceUrl,
    });
    setAttendedVal(item.isRecorded ? item.attended : true);
    setRoleVal(item.role);
    setPointsVal(item.pointsAwarded);
    setEvidenceUrlVal(item.evidenceUrl || "");
  };

  const handleOpenWalkInModal = (alumnus: AlumniListItem) => {
    setSaveError(null);
    setIsWalkInModalOpen(false);
    setActiveModal({
      alumniId: alumnus.alumniId,
      alumniName: alumnus.fullName,
      invitationId: undefined,
      initialRole: "Walk-In Contributor",
      initialAttended: true,
      initialPoints: activity?.pointsWeight || 15,
      initialEvidenceUrl: "",
    });
    setAttendedVal(true);
    setRoleVal("Walk-In Contributor");
    setPointsVal(activity?.pointsWeight || 15);
    setEvidenceUrlVal("");
  };

  const handleSaveAttendance = () => {
    if (!activeModal || !activityId) return;
    setSaveError(null);
    setSaveSuccessMsg(null);

    const trimmedRole = roleVal.trim() || "Participant";
    if (attendedVal && trimmedRole.length < 2) {
      setSaveError("Confirmed role must be at least 2 characters.");
      return;
    }
    if (attendedVal && (pointsVal < 1 || pointsVal > 100)) {
      setSaveError("Contribution points must be between 1 and 100.");
      return;
    }
    const trimmedEvidence = evidenceUrlVal.trim();
    if (trimmedEvidence && !/^https?:\/\/.+/i.test(trimmedEvidence)) {
      setSaveError("Supporting evidence link must be a valid http:// or https:// URL.");
      return;
    }

    recordAttendance(
      {
        activityId,
        alumniId: activeModal.alumniId,
        invitationId: activeModal.invitationId,
        role: trimmedRole,
        attended: attendedVal,
        pointsAwarded: attendedVal ? pointsVal : 0,
        evidenceUrl: trimmedEvidence || undefined,
        completionStatus: attendedVal ? "COMPLETED" : "ABSENT",
      },
      {
        onSuccess: (saved) => {
          setActiveModal(null);
          setSaveSuccessMsg(
            saved.requiresApproval
              ? `${saved.alumniName}'s participation (+${saved.pointsAwarded} pts) exceeds ${dualSignOffThreshold} pts and was queued for College Admin dual sign-off.`
              : `Attendance recorded for ${saved.alumniName}.`
          );
        },
        onError: (err) => {
          setSaveError(getErrorMessage(err, "Failed to save participation record."));
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      {/* 1. Left Persistent Sidebar */}
      <AdminSidebar activeNav="participation" />

      {/* 2. Right Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            { label: "Workspace", href: "/coordinator/dashboard" },
            { label: "Activities", href: "/coordinator/activities" },
            { label: activity?.title || "Attendance Roster" },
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
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Post-Event Attendance
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                  Attendance & Contribution Points
                </h1>

                {/* Active Event Dropdown Selector */}
                {allActivities.length > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-medium">Select event:</span>
                    <select
                      value={activityId}
                      onChange={(e) =>
                        navigate(`/coordinator/activities/${e.target.value}/participation`)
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

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWalkInSearch("");
                    setIsWalkInModalOpen(true);
                  }}
                  disabled={!activityId}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-iris text-white text-xs font-semibold hover:bg-brand-iris/90 transition-colors shadow-xs disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  Record Walk-In Participant
                </button>
                <button
                  onClick={() => navigate(`/coordinator/activities/${activityId}/invitations`)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Users className="h-4 w-4 text-slate-500" />
                  View Invitations Roster
                </button>
              </div>
            </div>

            {/* Event Summary Details */}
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
                <span className="flex items-center gap-1.5 text-brand-iris font-semibold">
                  <Award className="h-3.5 w-3.5" />
                  Standard Points: {activity.pointsWeight} pts
                </span>
              </div>
            )}
          </div>

          {/* ── Main Container ─────────────────────────────────────────────── */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {(isActivityError || isInvitationsError || isParticipationsError) && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-2"
              >
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  {getErrorMessage(
                    activityError || invitationsError || participationsError,
                    "Failed to load activity attendance records. Please refresh the page."
                  )}
                </span>
              </div>
            )}

            {saveSuccessMsg && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{saveSuccessMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSaveSuccessMsg(null)}
                  className="font-semibold text-emerald-700 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* KPI Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Confirmed Invitees
                </span>
                <p className="text-2xl font-bold text-slate-900">{totalEligible}</p>
                <p className="text-xs text-slate-400">Alumni who accepted RSVP</p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                  Verified Attended
                </span>
                <p className="text-2xl font-bold text-emerald-700">
                  {verifiedAttendedCount}
                  <span className="text-xs text-slate-400 font-normal"> / {totalEligible}</span>
                </p>
                <p className="text-xs text-slate-400">Attendance recorded & validated</p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-iris">
                  Points Credited
                </span>
                <p className="text-2xl font-bold text-brand-iris">{totalPointsAwarded} pts</p>
                <p className="text-xs text-slate-400">Directly posted to contribution ledger</p>
              </div>
            </div>

            {/* Attendance Roster Table Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Post-Event Attendance & Verification Roster
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Confirm participation to grant official points toward the MES IMCC Annual Alumni
                    Honors.
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by alumnus or role…"
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
                  />
                </div>
              </div>

              {/* Roster List */}
              {loadingInvitations || loadingParticipations ? (
                <TableSkeleton
                  rows={5}
                  columns={6}
                  showAvatar={false}
                  label="Loading participation records"
                />
              ) : filteredRoster.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <FileCheck2 className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">
                    No confirmed invitees found
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Alumni who accept their event invitations appear here automatically, or you can
                    record an uninvited walk-in contributor manually.
                  </p>
                  {activityId > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setWalkInSearch("");
                        setIsWalkInModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-iris text-white text-xs font-semibold hover:bg-brand-iris/90 transition-colors"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Record Walk-In Participant
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Attendance Cards (< 768px) */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {filteredRoster.map((item) => (
                      <div key={item.alumniId} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">
                              {item.alumniName}
                            </p>
                            {item.alumniEmail && (
                              <p className="text-[11px] text-slate-400 truncate">
                                {item.alumniEmail}
                              </p>
                            )}
                          </div>
                          {item.isRecorded ? (
                            item.completionStatus === "REJECTED" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                                <XCircle className="h-3 w-3" />
                                Rejected
                              </span>
                            ) : item.attended ? (
                              !item.verifiedAt ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                                  <Clock className="h-3 w-3" />
                                  Pending Sign-Off
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Attended
                                </span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                                <XCircle className="h-3 w-3" />
                                Absent
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                              <Clock className="h-3 w-3" />
                              Awaiting Mark
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <span className="font-medium text-slate-700">{item.role}</span>
                          {item.isRecorded && item.attended ? (
                            <span className="font-bold text-brand-iris">
                              +{item.pointsAwarded} pts
                            </span>
                          ) : (
                            <span className="text-slate-400">0 pts</span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          {item.evidenceUrl ? (
                            <a
                              href={item.evidenceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-iris hover:underline"
                            >
                              View Evidence
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">No evidence attached</span>
                          )}
                          <button
                            onClick={() => handleOpenAttendanceModal(item)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-brand-iris hover:text-white hover:border-brand-iris transition-colors"
                          >
                            {item.isRecorded ? "Edit Record" : "Record Attendance"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Attendance Table (>= 768px) */}
                  <div
                    role="region"
                    aria-label="Post-event attendance roster"
                    className="hidden md:block overflow-x-auto"
                  >
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                        <tr>
                          <th scope="col" className="px-5 py-3.5">
                            Alumnus
                          </th>
                          <th scope="col" className="px-4 py-3.5">
                            Assigned Role
                          </th>
                          <th scope="col" className="px-4 py-3.5">
                            Attendance Status
                          </th>
                          <th scope="col" className="px-4 py-3.5">
                            Contribution Points
                          </th>
                          <th scope="col" className="px-4 py-3.5">
                            Evidence
                          </th>
                          <th scope="col" className="px-5 py-3.5 text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRoster.map((item) => (
                          <tr
                            key={item.alumniId}
                            className="hover:bg-slate-50/60 transition-colors"
                          >
                            <td className="px-5 py-4">
                              <div className="font-bold text-slate-900">{item.alumniName}</div>
                              {item.alumniEmail && (
                                <div className="text-[11px] text-slate-400">{item.alumniEmail}</div>
                              )}
                            </td>

                            <td className="px-4 py-4 font-medium text-slate-700">{item.role}</td>

                            <td className="px-4 py-4">
                              {item.isRecorded ? (
                                item.completionStatus === "REJECTED" ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    <XCircle className="h-3 w-3" />
                                    Rejected
                                  </span>
                                ) : item.attended ? (
                                  !item.verifiedAt ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                      <Clock className="h-3 w-3" />
                                      Pending Admin Sign-Off
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Attended
                                    </span>
                                  )
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    <XCircle className="h-3 w-3" />
                                    Absent
                                  </span>
                                )
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  <Clock className="h-3 w-3" />
                                  Awaiting Mark
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-4">
                              {item.isRecorded && item.attended ? (
                                <span className="font-bold text-brand-iris flex items-center gap-1">
                                  <Sparkles className="h-3.5 w-3.5" />+{item.pointsAwarded} pts
                                </span>
                              ) : (
                                <span className="text-slate-400">0 pts</span>
                              )}
                            </td>

                            <td className="px-4 py-4">
                              {item.evidenceUrl ? (
                                <a
                                  href={item.evidenceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-iris hover:underline"
                                >
                                  View Evidence
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span className="text-slate-300">None attached</span>
                              )}
                            </td>

                            <td className="px-5 py-4 text-right">
                              <button
                                onClick={() => handleOpenAttendanceModal(item)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-brand-iris hover:text-white hover:border-brand-iris transition-colors"
                              >
                                {item.isRecorded ? "Edit Record" : "Record Attendance"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* ── Walk-In Verified Alumni Picker Modal ─────────────────────────── */}
      {isWalkInModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsWalkInModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-iris">
                  Walk-In Attendance
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Select Verified Alumnus
                </h3>
                <p className="text-xs text-slate-500">
                  Add a verified alumnus who attended without an accepted RSVP.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsWalkInModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={walkInSearch}
                onChange={(e) => setWalkInSearch(e.target.value)}
                placeholder="Search verified alumni by name, company, or program…"
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
              />
            </div>

            {walkInDirectoryError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
              >
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>Failed to load verified alumni directory.</span>
              </div>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {loadingWalkInDirectory ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-iris" />
                  Loading verified alumni…
                </div>
              ) : (
                (() => {
                  const existingIds = new Set(rosterItems.map((r) => r.alumniId));
                  const candidates = (verifiedAlumniResponse?.data ?? []).filter(
                    (a) => !existingIds.has(a.alumniId)
                  );
                  if (candidates.length === 0) {
                    return (
                      <div className="py-10 text-center text-xs text-slate-500 px-4">
                        No additional verified alumni match your search.
                      </div>
                    );
                  }
                  return candidates.map((alumnus) => (
                    <button
                      key={alumnus.alumniId}
                      type="button"
                      onClick={() => handleOpenWalkInModal(alumnus)}
                      className="w-full text-left px-4 py-3 hover:bg-brand-iris/5 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {alumnus.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {alumnus.program} · Class of {alumnus.graduationYear}
                          {alumnus.organization ? ` · ${alumnus.organization}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-brand-iris">
                        Select →
                      </span>
                    </button>
                  ));
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Attendance & Points Award Modal ───────────────────────────────── */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-iris">
                Post-Event Verification
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                Record Participation for {activeModal.alumniName}
              </h3>
              <p className="text-xs text-slate-500">{activity?.title}</p>
            </div>

            <div className="space-y-4 pt-2">
              {/* Attendance Toggle */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">
                  Attendance Confirmation <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAttendedVal(true)}
                    className={cn(
                      "flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all",
                      attendedVal
                        ? "bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Attended & Contributed
                  </button>

                  <button
                    type="button"
                    onClick={() => setAttendedVal(false)}
                    className={cn(
                      "flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all",
                      !attendedVal
                        ? "bg-rose-50 border-rose-500 text-rose-700 shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    <XCircle className="h-4 w-4 text-rose-600" />
                    Absent / Did Not Attend
                  </button>
                </div>
              </div>

              {attendedVal && (
                <>
                  {/* Contribution Role */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Confirmed Role / Contribution Type
                    </label>
                    <input
                      type="text"
                      value={roleVal}
                      onChange={(e) => setRoleVal(e.target.value)}
                      placeholder="e.g. Keynote Speaker & Hackathon Judge"
                      className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
                    />
                  </div>

                  {/* Points Awarded */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700">
                        Contribution Points to Credit
                      </label>
                      <span className="text-[11px] text-slate-400">
                        Rubric standard: {activity?.pointsWeight || 15} pts
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={pointsVal}
                        onChange={(e) => setPointsVal(parseInt(e.target.value, 10) || 0)}
                        className="w-28 px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold text-brand-iris focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
                      />
                      <span className="text-xs font-semibold text-slate-500">Points</span>
                    </div>
                    {pointsVal > dualSignOffThreshold && (
                      <p className="mt-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Exceeds {dualSignOffThreshold} pt dual sign-off threshold — College Admin
                        approval will be required before points credit.
                      </p>
                    )}
                  </div>

                  {/* Supporting Evidence URL */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Supporting Evidence (Photo, Brochure or Drive Link)
                    </label>
                    <div className="relative">
                      <input
                        type="url"
                        value={evidenceUrlVal}
                        onChange={(e) => setEvidenceUrlVal(e.target.value)}
                        placeholder="https://drive.google.com/file/d/..."
                        className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
                      />
                      <Upload className="h-4 w-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>
                </>
              )}

              {saveError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveAttendance}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-brand-iris text-white hover:bg-brand-iris/90 shadow-sm transition-all"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Save & Credit Points
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
