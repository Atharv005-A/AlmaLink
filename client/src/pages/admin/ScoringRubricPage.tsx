/**
 * ScoringRubricPage.tsx
 * -------------------------------------------------
 * Figma Reference: 3314:46772
 * Routes: /admin/rubric
 *
 * Module 6: Configurable Scoring Rubric Settings
 *  - Configurable points matrix for IMCC college activity types
 *  - Edit default points weights and activity descriptions
 *  - Policy threshold settings
 * -------------------------------------------------
 */

import React, { useEffect, useState } from "react";
import {
  Award,
  Sparkles,
  Edit2,
  CheckCircle2,
  RotateCcw,
  Shield,
  Loader2,
  AlertCircle,
  Clock,
  XCircle,
} from "lucide-react";

import {
  useScoringRubric,
  useUpdateScoringPolicy,
  useDualSignOffThreshold,
  useUpdateDualSignOffThreshold,
  useResetScoringRubric,
  usePendingParticipationApprovals,
  useReviewPendingParticipation,
} from "@/api/participations.api";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { ConfirmActionModal } from "@/components/common/ConfirmActionModal";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/utils";
import { ScoringPolicyDTO } from "@almalink/shared";

export const ScoringRubricPage: React.FC = () => {
  const {
    data: policies = [],
    isLoading,
    isError: isRubricError,
    error: rubricError,
  } = useScoringRubric();
  const { data: thresholdConfig } = useDualSignOffThreshold();
  const {
    data: pendingApprovals = [],
    isLoading: loadingApprovals,
    isError: isApprovalsError,
    error: approvalsError,
  } = usePendingParticipationApprovals(true);

  const { mutate: updatePolicy, isPending: isUpdating } = useUpdateScoringPolicy();
  const { mutate: updateThreshold, isPending: isSavingThreshold } = useUpdateDualSignOffThreshold();
  const { mutate: resetRubric, isPending: isResetting } = useResetScoringRubric();
  const { mutate: reviewApproval, isPending: isReviewing } = useReviewPendingParticipation();

  // ── Edit Modal State ──
  const [activePolicy, setActivePolicy] = useState<ScoringPolicyDTO | null>(null);
  const [editPoints, setEditPoints] = useState<number>(15);
  const [editDescription, setEditDescription] = useState<string>("");
  const [modalError, setModalError] = useState<string | null>(null);

  const [dualSignOffThreshold, setDualSignOffThreshold] = useState<number>(25);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (thresholdConfig?.thresholdPoints !== undefined) {
      setDualSignOffThreshold(thresholdConfig.thresholdPoints);
    }
  }, [thresholdConfig?.thresholdPoints]);

  const showSuccess = (msg: string) => {
    setErrorBanner(null);
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleOpenEdit = (policy: ScoringPolicyDTO) => {
    setErrorBanner(null);
    setModalError(null);
    setActivePolicy(policy);
    setEditPoints(policy.defaultPoints);
    setEditDescription(policy.description || "");
  };

  const handleSavePolicy = () => {
    if (!activePolicy) return;
    setModalError(null);

    if (!Number.isInteger(editPoints) || editPoints < 1 || editPoints > 100) {
      setModalError("Default points must be a whole number between 1 and 100.");
      return;
    }

    updatePolicy(
      {
        activityType: activePolicy.activityType,
        defaultPoints: editPoints,
        description: editDescription,
      },
      {
        onSuccess: () => {
          setActivePolicy(null);
          showSuccess("Scoring rubric policy updated successfully.");
        },
        onError: (err) => {
          setModalError(getErrorMessage(err, "Failed to update scoring policy."));
        },
      }
    );
  };

  const handleSaveThreshold = () => {
    setErrorBanner(null);
    if (
      !Number.isInteger(dualSignOffThreshold) ||
      dualSignOffThreshold < 1 ||
      dualSignOffThreshold > 100
    ) {
      setErrorBanner("Dual sign-off threshold must be a whole number between 1 and 100 points.");
      return;
    }
    updateThreshold(dualSignOffThreshold, {
      onSuccess: (saved) => {
        showSuccess(`Dual sign-off threshold saved (${saved.thresholdPoints} pts).`);
      },
      onError: (err) => {
        setErrorBanner(getErrorMessage(err, "Failed to update dual sign-off threshold."));
      },
    });
  };

  const handleConfirmResetDefaults = () => {
    setErrorBanner(null);
    resetRubric(undefined, {
      onSuccess: () => {
        setShowResetConfirm(false);
        showSuccess("All scoring policies and dual sign-off threshold reset to IMCC defaults.");
      },
      onError: (err) => {
        setShowResetConfirm(false);
        setErrorBanner(getErrorMessage(err, "Failed to reset scoring policies."));
      },
    });
  };

  const handleReviewApproval = (participationId: number, decision: "APPROVE" | "REJECT") => {
    setErrorBanner(null);
    reviewApproval(
      { participationId, decision },
      {
        onSuccess: () => {
          showSuccess(
            decision === "APPROVE"
              ? "High-point participation approved and credited."
              : "Pending points submission rejected."
          );
        },
        onError: (err) => {
          setErrorBanner(getErrorMessage(err, "Failed to process participation approval."));
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      {/* 1. Left Persistent Sidebar */}
      <AdminSidebar activeNav="rubric" />

      {/* 2. Right Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            { label: "Workspace", href: "/admin/dashboard" },
            { label: "Scoring Rubric" },
          ]}
        />

        <main className="flex-1 space-y-6 pb-20">
          {/* ── Top Header ─────────────────────────────────────────────────── */}
          <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-iris">
                    Governance & Policy
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                  Contribution Scoring Rubric
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  MES IMCC Pune institutional weightage policy for alumni activities and awards.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowResetConfirm(true)}
                  disabled={isResetting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                  Reset to IMCC Defaults
                </button>
              </div>
            </div>
          </div>

          {/* ── Main Container ─────────────────────────────────────────────── */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {savedNotice && (
              <div
                role="status"
                className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {(errorBanner || isRubricError || isApprovalsError) && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>
                    {errorBanner ||
                      getErrorMessage(
                        rubricError || approvalsError,
                        "Failed to load scoring rubric data. Please refresh the page."
                      )}
                  </span>
                </div>
                {errorBanner && (
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    className="font-semibold text-rose-700 hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            )}

            {/* Threshold & Policy Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-brand-iris/10 via-brand-iris/5 to-transparent border border-brand-iris/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-brand-iris text-white flex items-center justify-center shrink-0 shadow-sm shadow-brand-iris/30">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Contribution Ledger Integrity & Anti-Tamper Policy
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Points are automatically calculated when coordinators verify attendance.
                    Submissions exceeding {dualSignOffThreshold} points require College
                    Administrator dual sign-off.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label
                  htmlFor="dual-signoff-threshold"
                  className="text-xs font-bold text-slate-600"
                >
                  Dual Sign-Off Threshold:
                </label>
                <input
                  id="dual-signoff-threshold"
                  type="number"
                  min="1"
                  max="100"
                  value={dualSignOffThreshold}
                  onChange={(e) => setDualSignOffThreshold(parseInt(e.target.value, 10) || 1)}
                  className="w-16 px-2.5 py-1 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
                />
                <span className="text-xs text-slate-500">pts</span>
                <button
                  type="button"
                  onClick={handleSaveThreshold}
                  disabled={isSavingThreshold}
                  className="px-3 py-1.5 rounded-lg bg-brand-iris text-white text-xs font-semibold hover:bg-brand-iris/90 disabled:opacity-50"
                >
                  {isSavingThreshold ? "Saving…" : "Save"}
                </button>
              </div>
            </div>

            {/* Rubric Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {isLoading
                ? Array.from({ length: 4 }, (_, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-2 flex-1">
                          <Skeleton className="h-4 w-48 max-w-full" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                        <Skeleton rounded="full" className="h-6 w-16 shrink-0" />
                      </div>
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-4/5" />
                    </div>
                  ))
                : policies.map((policy) => (
                    <div
                      key={policy.policyId}
                      className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-brand-iris/10 text-brand-iris flex items-center justify-center font-bold text-xs shrink-0">
                              <Sparkles className="h-4 w-4" />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 leading-snug">
                                {policy.activityType}
                              </h3>
                              <span className="text-[11px] text-slate-400">
                                Policy ID: #{policy.policyId}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-brand-iris text-white shadow-xs">
                              <Award className="h-3.5 w-3.5" />
                              {policy.defaultPoints} pts
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {policy.description ||
                            "Standard MES IMCC activity contribution weightage."}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-400 text-[11px]">
                          Last modified:{" "}
                          {policy.updatedAt
                            ? new Date(policy.updatedAt).toLocaleDateString("en-IN")
                            : "Default"}
                        </span>

                        <button
                          onClick={() => handleOpenEdit(policy)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
                        >
                          <Edit2 className="h-3 w-3" />
                          Edit Weight
                        </button>
                      </div>
                    </div>
                  ))}
            </div>

            {/* Admin Dual Sign-Off Queue */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-600" />
                    Pending Dual Sign-Off Queue
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Attendance submissions exceeding {dualSignOffThreshold} pts await College
                    Administrator review before points credit to the leaderboard.
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  {pendingApprovals.length} Pending
                </span>
              </div>

              {loadingApprovals ? (
                <TableSkeleton
                  rows={3}
                  columns={5}
                  showAvatar={false}
                  label="Loading pending dual sign-off approvals"
                />
              ) : pendingApprovals.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No high-point submissions awaiting dual sign-off.
                </div>
              ) : (
                <>
                  {/* Mobile Cards (< 768px) */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {pendingApprovals.map((item) => (
                      <div key={item.participationId} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-sm text-slate-900">{item.alumniName}</p>
                            <p className="text-xs text-slate-500">{item.activityTitle}</p>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            +{item.pointsAwarded} pts
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Role: <span className="font-medium">{item.role}</span> · {item.cellName}
                        </p>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() => handleReviewApproval(item.participationId, "REJECT")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() => handleReviewApproval(item.participationId, "APPROVE")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table (>= 768px) */}
                  <div
                    role="region"
                    aria-label="Pending dual sign-off participation approvals"
                    className="hidden md:block overflow-x-auto"
                  >
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                        <tr>
                          <th scope="col" className="px-5 py-3">
                            Alumnus
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Event & Cell
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Role
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Points Requested
                          </th>
                          <th scope="col" className="px-5 py-3 text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pendingApprovals.map((item) => (
                          <tr key={item.participationId} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3.5 font-semibold text-slate-900">
                              {item.alumniName}
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-medium text-slate-800">{item.activityTitle}</p>
                              <p className="text-[11px] text-slate-400">{item.cellName}</p>
                            </td>
                            <td className="px-4 py-3.5 text-slate-700">{item.role}</td>
                            <td className="px-4 py-3.5">
                              <span className="px-2.5 py-0.5 rounded-full font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                +{item.pointsAwarded} pts
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right space-x-2">
                              <button
                                type="button"
                                disabled={isReviewing}
                                onClick={() => handleReviewApproval(item.participationId, "REJECT")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={isReviewing}
                                onClick={() =>
                                  handleReviewApproval(item.participationId, "APPROVE")
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve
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

      {/* ── Edit Policy Modal ─────────────────────────────────────────────── */}
      {activePolicy && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActivePolicy(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-iris">
                Edit Scoring Weight
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                {activePolicy.activityType}
              </h3>
            </div>

            <div className="space-y-4 pt-1">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Default Points Awarded <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={editPoints}
                    onChange={(e) => setEditPoints(parseInt(e.target.value, 10) || 0)}
                    className="w-28 px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-brand-iris focus:outline-none focus:ring-2 focus:ring-brand-iris/20"
                  />
                  <span className="text-xs font-semibold text-slate-500">Points per session</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Policy Description / Criteria
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-iris/20 resize-none"
                />
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSavePolicy}
                disabled={isUpdating}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-brand-iris text-white hover:bg-brand-iris/90 shadow-sm transition-all"
              >
                {isUpdating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={showResetConfirm}
        title="Reset scoring rubric to IMCC defaults?"
        description="This will restore all six institutional scoring policies and reset the dual sign-off threshold back to 25 points."
        confirmLabel={isResetting ? "Resetting..." : "Reset Defaults"}
        variant="primary"
        isPending={isResetting}
        onCancel={() => setShowResetConfirm(false)}
        onConfirm={handleConfirmResetDefaults}
      />
    </div>
  );
};
