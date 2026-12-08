import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Role } from "@almalink/shared";
import { getStoredUser } from "@/lib/auth-storage";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { ProfileDetailSkeleton } from "@/components/ui/skeleton";
import { alumniDirectoryApi } from "@/api/alumni-directory.api";
import {
  EditAlumniProfileModal,
  AdjustAlumniPointsModal,
  ToggleAlumniStatusModal,
} from "@/components/modules/alumni/AdminAlumniActionModals";
import {
  ArrowLeft,
  GraduationCap,
  Mail,
  Phone,
  Building,
  Briefcase,
  Award,
  CheckCircle2,
  Clock,
  Linkedin,
  Calendar,
  Edit3,
  UserX,
  UserCheck,
} from "lucide-react";

export const AlumniDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const currentUser = getStoredUser<{ role?: Role | string }>();
  const isAdmin =
    currentUser?.role === Role.SUPER_ADMIN || currentUser?.role === Role.COLLEGE_ADMIN;
  const isCoordinator = currentUser
    ? currentUser.role === Role.CELL_COORDINATOR
    : window.location.pathname.startsWith("/coordinator");
  const workspaceBase = isCoordinator ? "/coordinator" : "/admin";

  const [activeModal, setActiveModal] = useState<"edit" | "points" | "status" | null>(null);
  const [selectedParticipationId, setSelectedParticipationId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["alumni-detail", id],
    queryFn: () => alumniDirectoryApi.getAlumniById(id!),
    enabled: !!id,
  });

  const refreshProfile = async (message: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["alumni-detail", id] }),
      queryClient.invalidateQueries({ queryKey: ["alumni-directory"] }),
    ]);
    setActionError(null);
    setActiveModal(null);
    setFeedbackBanner(message);
  };

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof alumniDirectoryApi.updateAlumniByAdmin>[1]) =>
      alumniDirectoryApi.updateAlumniByAdmin(id!, payload),
    onSuccess: (res) => refreshProfile(res.message || "Profile updated successfully."),
    onError: (err: unknown) =>
      setActionError(err instanceof Error ? err.message : "Failed to update profile."),
  });

  const statusMutation = useMutation({
    mutationFn: (payload: { status: "ACTIVE" | "ARCHIVED"; reason?: string }) =>
      alumniDirectoryApi.updateAlumniStatus(id!, payload),
    onSuccess: (res) => refreshProfile(res.message || "Account status updated."),
    onError: (err: unknown) =>
      setActionError(err instanceof Error ? err.message : "Failed to update account status."),
  });

  const pointsMutation = useMutation({
    mutationFn: (payload: { participationId: number; newPoints: number; reason: string }) =>
      alumniDirectoryApi.adjustAlumniPoints(id!, payload),
    onSuccess: (res) => refreshProfile(res.message || "Points adjusted successfully."),
    onError: (err: unknown) =>
      setActionError(err instanceof Error ? err.message : "Failed to adjust points."),
  });

  const profile = data?.data;

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      <AdminSidebar activeNav="alumni" />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            {
              label: isCoordinator ? "Cell Workspace" : "Admin",
              href: `${workspaceBase}/dashboard`,
            },
            { label: "Alumni Directory", href: `${workspaceBase}/alumni` },
            { label: profile ? profile.fullName : "Profile Detail" },
          ]}
        />

        <main className="flex-1 p-6 sm:p-8 space-y-6 max-w-[1280px] w-full">
          {/* Back link & Admin Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <Link
              to={`${workspaceBase}/alumni`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Alumni Directory</span>
            </Link>

            {isAdmin && profile && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setActiveModal("edit");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
                >
                  <Edit3 className="h-3.5 w-3.5 text-brand-iris" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setSelectedParticipationId(profile.participations[0]?.participationId ?? null);
                    setActiveModal("points");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100 shadow-xs transition-colors"
                >
                  <Award className="h-3.5 w-3.5 text-amber-600" />
                  <span>Adjust Points</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setActiveModal("status");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-xs transition-colors ${
                    profile.userStatus === "ARCHIVED"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  }`}
                >
                  {profile.userStatus === "ARCHIVED" ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Reactivate Account</span>
                    </>
                  ) : (
                    <>
                      <UserX className="h-3.5 w-3.5" />
                      <span>Deactivate Account</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {feedbackBanner && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
              <span>{feedbackBanner}</span>
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                className="text-emerald-600 hover:text-emerald-900 font-semibold"
              >
                Dismiss
              </button>
            </div>
          )}

          {isLoading ? (
            <ProfileDetailSkeleton label="Loading alumnus profile details" />
          ) : error || !profile ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center">
              <p className="text-slate-700 font-semibold">Alumnus not found</p>
              <p className="text-xs text-slate-400 mt-1">
                The requested profile does not exist or was removed.
              </p>
            </div>
          ) : (
            <>
              {/* Profile Header Card */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="h-16 w-16 rounded-2xl bg-brand-iris/10 text-brand-iris font-bold text-2xl flex items-center justify-center shrink-0">
                    {profile.fullName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h1 className="text-2xl font-bold text-slate-900">{profile.fullName}</h1>
                      {profile.verificationStatus === "VERIFIED" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Verified Alumnus</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{profile.verificationStatus}</span>
                        </span>
                      )}
                      {profile.userStatus === "ARCHIVED" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <UserX className="h-3.5 w-3.5" />
                          <span>Account Deactivated</span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-4 w-4 text-slate-400" />
                        <span>
                          {profile.program} · Class of {profile.graduationYear}
                        </span>
                      </span>
                      <span>·</span>
                      <span className="font-mono text-xs text-slate-400">
                        Roll: {profile.enrollmentNo}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Points card */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center gap-4 shrink-0">
                  <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Earned Points
                    </p>
                    <p className="text-2xl font-bold font-mono text-slate-900 mt-0.5">
                      {profile.totalPoints}{" "}
                      <span className="text-xs font-normal text-slate-500">pts</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Grid 2-columns */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left Column: Contact & Professional */}
                <div className="space-y-6 md:col-span-1">
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Contact & Info
                    </h2>
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center gap-2.5 text-slate-600">
                        <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate">{profile.email}</span>
                      </div>
                      <div className="flex items-center gap-2.5 text-slate-600">
                        <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>{profile.phone}</span>
                      </div>
                      {profile.linkedinUrl && (
                        <div className="flex items-center gap-2.5 text-brand-iris">
                          <Linkedin className="h-4 w-4 shrink-0" />
                          <a
                            href={profile.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline truncate"
                          >
                            LinkedIn Profile
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Professional Career
                    </h2>
                    <div className="space-y-3 text-xs">
                      <div>
                        <p className="text-slate-400 text-[11px]">Current Designation</p>
                        <p className="font-semibold text-slate-800 text-sm mt-0.5 flex items-center gap-1.5">
                          <Briefcase className="h-4 w-4 text-slate-400" />
                          <span>{profile.designation || "Not specified"}</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Organization / Company</p>
                        <p className="font-semibold text-slate-800 text-sm mt-0.5 flex items-center gap-1.5">
                          <Building className="h-4 w-4 text-slate-400" />
                          <span>{profile.organization || "Not specified"}</span>
                        </p>
                      </div>
                      {profile.industry && (
                        <div>
                          <p className="text-slate-400 text-[11px]">Industry Domain</p>
                          <p className="font-medium text-slate-700 mt-0.5">{profile.industry}</p>
                        </div>
                      )}
                      {profile.skills?.length > 0 && (
                        <div>
                          <p className="text-slate-400 text-[11px] mb-1.5">Skills & Expertise</p>
                          <div className="flex flex-wrap gap-1">
                            {profile.skills.map((s, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px]"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Engagement Preferences
                    </h2>
                    <div>
                      <p className="text-slate-400 text-[11px]">Availability</p>
                      <p className="font-medium text-slate-700 mt-0.5">
                        {profile.availability || "Not specified"}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400 text-[11px]">Preferred Format</p>
                      <p className="font-medium text-slate-700 mt-0.5">
                        {profile.preferredFormat || "Flexible / Any"}
                      </p>
                    </div>
                    {profile.preferredActivities?.length > 0 && (
                      <div>
                        <p className="text-slate-400 text-[11px] mb-1.5">Preferred Activities</p>
                        <div className="flex flex-wrap gap-1">
                          {profile.preferredActivities.map((act, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-brand-iris/10 text-brand-iris text-[11px] font-medium"
                            >
                              {act}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Engagement & Participation History */}
                <div className="space-y-6 md:col-span-2">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                    <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center justify-between">
                      <span>Event Participation & Contribution Record</span>
                      <span className="text-xs font-normal text-slate-400">
                        {profile.participations?.length || 0} activities completed
                      </span>
                    </h2>

                    {profile.participations?.length === 0 ? (
                      <div className="py-8 text-center text-slate-400 text-xs">
                        No recorded event participation yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {profile.participations.map((p) => (
                          <div
                            key={p.participationId}
                            className="py-3.5 flex items-center justify-between gap-4"
                          >
                            <div>
                              <p className="font-semibold text-slate-900 text-sm">
                                {p.activityTitle}
                              </p>
                              <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  <span>{new Date(p.date).toLocaleDateString()}</span>
                                </span>
                                {p.cellName && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                                    {p.cellName}
                                  </span>
                                )}
                                <span>{p.activityType}</span>
                              </div>
                            </div>

                            <div className="text-right shrink-0 flex items-center gap-2">
                              <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg text-xs">
                                +{p.pointsAwarded} pts
                              </span>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionError(null);
                                    setSelectedParticipationId(p.participationId);
                                    setActiveModal("points");
                                  }}
                                  className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                                >
                                  Adjust
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {isAdmin && profile && (
        <>
          <EditAlumniProfileModal
            open={activeModal === "edit"}
            profile={profile}
            isSaving={updateMutation.isPending}
            error={activeModal === "edit" ? actionError : null}
            onClose={() => setActiveModal(null)}
            onSubmit={async (payload) => {
              setActionError(null);
              await updateMutation.mutateAsync(payload);
            }}
          />
          <AdjustAlumniPointsModal
            open={activeModal === "points"}
            participations={profile.participations}
            initialParticipationId={selectedParticipationId}
            isSaving={pointsMutation.isPending}
            error={activeModal === "points" ? actionError : null}
            onClose={() => setActiveModal(null)}
            onSubmit={async (payload) => {
              setActionError(null);
              await pointsMutation.mutateAsync(payload);
            }}
          />
          <ToggleAlumniStatusModal
            open={activeModal === "status"}
            fullName={profile.fullName}
            currentStatus={profile.userStatus || "ACTIVE"}
            isSaving={statusMutation.isPending}
            error={activeModal === "status" ? actionError : null}
            onClose={() => setActiveModal(null)}
            onConfirm={async (payload) => {
              setActionError(null);
              await statusMutation.mutateAsync(payload);
            }}
          />
        </>
      )}
    </div>
  );
};
