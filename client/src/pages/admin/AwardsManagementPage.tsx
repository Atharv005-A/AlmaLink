/**
 * AwardsManagementPage.tsx
 * -------------------------------------------------
 * Module 7: Annual Alumni of the Year Awards & Staff Voting
 * (Figma Frames 3314:46554, 3314:46645, 3314:46718)
 *
 * Capabilities:
 *  - Coordinator Nominations (up to 3 per cell with citations)
 *  - College Administration curation of Top 5 Shortlist Draft
 *  - Staff Voting Round (1 vote per staff member per academic year)
 *  - Final Winner Confirmation & Official IMCC Branded Certificate Generation
 * -------------------------------------------------
 */

import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  useAwardCycle,
  useOpenNominationWindow,
  useExtendNominationWindow,
  useCloseNominationWindow,
  useOpenVotingWindow,
  useExtendVotingWindow,
  useCloseVotingWindow,
  useAnnounceAwardResult,
  useAwardNominations,
  useCreateNomination,
  useAwardShortlist,
  useUpdateShortlist,
  useVotingStatus,
  useCastAwardVote,
  useAwardWinner,
} from "@/api/awards.api";
import { alumniDirectoryApi } from "@/api/alumni-directory.api";
import { getStoredUser } from "@/lib/auth-storage";
import { getCurrentAcademicYear, getErrorMessage } from "@/lib/utils";
import { AwardNominationDTO, AwardNominationStatus } from "@almalink/shared";
import {
  AnnounceResultModal,
  AwardCycleBanner,
  CloseWindowModal,
  ExtendWindowModal,
  OpenWindowDatesModal,
  formatIstDateLabel,
} from "@/components/modules/awards/AwardCycleGovernance";
import {
  Award,
  Trophy,
  Vote,
  FileCheck2,
  CheckCircle2,
  Sparkles,
  Download,
  Printer,
  AlertCircle,
  Lock,
  Star,
  X,
  Quote,
} from "lucide-react";

export const AwardsManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"NOMINATIONS" | "VOTING" | "WINNER">("NOMINATIONS");
  const academicYear = getCurrentAcademicYear();

  // Nomination form modal state (Coordinator only)
  const [isNominateModalOpen, setIsNominateModalOpen] = useState(false);
  const [nomAlumniId, setNomAlumniId] = useState<number>(0);
  const [nomJustification, setNomJustification] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);

  // HOD Cycle Governance modals & feedback
  const [windowModalKind, setWindowModalKind] = useState<"nomination" | "voting" | null>(null);
  const [extendModalKind, setExtendModalKind] = useState<"nomination" | "voting" | null>(null);
  const [closeModalKind, setCloseModalKind] = useState<"nomination" | "voting" | null>(null);
  const [isAnnounceModalOpen, setIsAnnounceModalOpen] = useState(false);
  const [announceTiedCandidates, setAnnounceTiedCandidates] = useState<AwardNominationDTO[]>([]);
  const [cycleModalError, setCycleModalError] = useState<string | null>(null);
  const [cycleSuccessMsg, setCycleSuccessMsg] = useState<string | null>(null);
  const [cycleErrorMsg, setCycleErrorMsg] = useState<string | null>(null);

  // Voting state
  const [selectedBallotId, setSelectedBallotId] = useState<number | null>(null);
  const [voteSuccessMsg, setVoteSuccessMsg] = useState<string | null>(null);
  const [voteErrorMsg, setVoteErrorMsg] = useState<string | null>(null);

  const currentUser = getStoredUser();
  const isCoordinator = currentUser?.role === "CELL_COORDINATOR";
  const userCellId = currentUser?.cellId ?? undefined;
  const userCellName = currentUser?.cellName || "Assigned Cell";

  const { data: verifiedAlumniRes } = useQuery({
    queryKey: ["verified-alumni-options"],
    queryFn: () => alumniDirectoryApi.getAlumniList({ status: "VERIFIED", limit: 100 }),
    enabled: isCoordinator,
  });
  const verifiedAlumni = verifiedAlumniRes?.data || [];

  useEffect(() => {
    if (verifiedAlumni.length > 0 && nomAlumniId === 0) {
      setNomAlumniId(verifiedAlumni[0].alumniId);
    }
  }, [verifiedAlumni, nomAlumniId]);

  // API hooks
  const {
    data: cycle,
    isLoading: loadingCycle,
    isError: isCycleError,
    error: cycleErrObj,
  } = useAwardCycle(academicYear);
  const {
    data: nominations = [],
    isLoading: loadingNominations,
    isError: isNominationsError,
    error: nominationsErrObj,
  } = useAwardNominations({
    academicYear,
  });
  const { data: shortlist = [] } = useAwardShortlist(academicYear);
  const {
    data: votingStatus,
    isError: isVotingError,
    error: votingErrObj,
  } = useVotingStatus(academicYear);
  const {
    data: currentWinner,
    isError: isWinnerError,
    error: winnerErrObj,
  } = useAwardWinner(academicYear);

  const openNominationMutation = useOpenNominationWindow();
  const extendNominationMutation = useExtendNominationWindow();
  const closeNominationMutation = useCloseNominationWindow();
  const openVotingMutation = useOpenVotingWindow();
  const extendVotingMutation = useExtendVotingWindow();
  const closeVotingMutation = useCloseVotingWindow();
  const announceResultMutation = useAnnounceAwardResult();
  const updateShortlistMutation = useUpdateShortlist();
  const createNominationMutation = useCreateNomination();
  const castVoteMutation = useCastAwardVote();

  const myCellNominationsCount = userCellId
    ? nominations.filter((n) => n.cellId === userCellId).length
    : 0;

  const explicitShortlistIds = nominations
    .filter((n) => n.status === AwardNominationStatus.SHORTLISTED)
    .map((n) => n.nominationId);

  const isVotingLifecycleStarted = Boolean(
    cycle?.phase === "VOTING_SCHEDULED" ||
    cycle?.phase === "VOTING_OPEN" ||
    cycle?.phase === "VOTING_ENDED" ||
    cycle?.phase === "COMPLETED"
  );

  // Handle Opening / Editing Nomination or Voting Window Dates
  const handleWindowDatesSubmit = async (payload: {
    academicYear: string;
    startDate: string;
    endDate: string;
    shortlistNominationIds?: number[];
    message?: string;
  }) => {
    setCycleModalError(null);
    setCycleSuccessMsg(null);
    setCycleErrorMsg(null);
    try {
      if (windowModalKind === "voting") {
        const res = await openVotingMutation.mutateAsync({
          academicYear: payload.academicYear,
          votingStartAt: payload.startDate,
          votingEndAt: payload.endDate,
          shortlistNominationIds: payload.shortlistNominationIds,
          message: payload.message,
        });
        setWindowModalKind(null);
        setCycleSuccessMsg(res.message);
        setActiveTab("VOTING");
      } else {
        const res = await openNominationMutation.mutateAsync({
          academicYear: payload.academicYear,
          nominationStartAt: payload.startDate,
          nominationEndAt: payload.endDate,
          message: payload.message,
        });
        setWindowModalKind(null);
        setCycleSuccessMsg(res.message);
      }
    } catch (err) {
      setCycleModalError(getErrorMessage(err, "Failed to save window schedule."));
    }
  };

  // Handle Extending Nomination or Voting Closing Date
  const handleExtendWindowSubmit = async (payload: {
    academicYear: string;
    newEndAt: string;
    message?: string;
  }) => {
    setCycleModalError(null);
    setCycleSuccessMsg(null);
    setCycleErrorMsg(null);
    try {
      const res =
        extendModalKind === "voting"
          ? await extendVotingMutation.mutateAsync({
              academicYear: payload.academicYear,
              votingEndAt: payload.newEndAt,
              message: payload.message,
            })
          : await extendNominationMutation.mutateAsync({
              academicYear: payload.academicYear,
              nominationEndAt: payload.newEndAt,
              message: payload.message,
            });
      setExtendModalKind(null);
      setCycleSuccessMsg(res.message);
    } catch (err) {
      setCycleModalError(getErrorMessage(err, "Failed to extend closing date."));
    }
  };

  // Handle Closing Nomination or Voting Window Early
  const handleCloseWindowConfirm = async (payload: { academicYear: string; message?: string }) => {
    setCycleModalError(null);
    setCycleSuccessMsg(null);
    setCycleErrorMsg(null);
    try {
      const res =
        closeModalKind === "voting"
          ? await closeVotingMutation.mutateAsync(payload)
          : await closeNominationMutation.mutateAsync(payload);
      setCloseModalKind(null);
      setCycleSuccessMsg(res.message);
    } catch (err) {
      setCycleModalError(getErrorMessage(err, "Failed to close window."));
    }
  };

  // Handle Announcing Final Result (with blind 409 tie-breaker handling)
  const handleAnnounceResultSubmit = async (payload: {
    academicYear: string;
    winnerNominationId?: number;
    message?: string;
  }) => {
    setCycleModalError(null);
    setCycleSuccessMsg(null);
    setCycleErrorMsg(null);
    try {
      const res = await announceResultMutation.mutateAsync(payload);
      setIsAnnounceModalOpen(false);
      setAnnounceTiedCandidates([]);
      setCycleSuccessMsg(res.message);
      setActiveTab("WINNER");
    } catch (err) {
      const axiosResp = (
        err as {
          response?: {
            status?: number;
            data?: { message?: string; tiedCandidates?: AwardNominationDTO[] };
          };
        }
      )?.response;
      if (axiosResp?.status === 409 && Array.isArray(axiosResp.data?.tiedCandidates)) {
        setAnnounceTiedCandidates(axiosResp.data.tiedCandidates);
        setCycleModalError(
          axiosResp.data.message || "Tie detected — select one of the tied finalists."
        );
        return;
      }
      setCycleModalError(getErrorMessage(err, "Failed to announce award result."));
    }
  };

  // Handle HOD toggling shortlist nominee before voting opens
  const handleToggleShortlist = async (nominationId: number) => {
    setCycleErrorMsg(null);
    setCycleSuccessMsg(null);
    const isCurrentlyShortlisted = explicitShortlistIds.includes(nominationId);
    if (!isCurrentlyShortlisted && explicitShortlistIds.length >= 5) {
      setCycleErrorMsg("Top shortlist draft cannot exceed 5 nominees.");
      return;
    }

    const nextIds = isCurrentlyShortlisted
      ? explicitShortlistIds.filter((id) => id !== nominationId)
      : [...explicitShortlistIds, nominationId];

    try {
      await updateShortlistMutation.mutateAsync({ academicYear, nominationIds: nextIds });
    } catch (err) {
      setCycleErrorMsg(getErrorMessage(err, "Failed to update finalist shortlist."));
    }
  };

  // Handle Nomination Submission (Cell Coordinator Only)
  const handleNominationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!userCellId) {
      setFormError("Your coordinator account is not assigned to a cell.");
      return;
    }

    if (!nomAlumniId) {
      setFormError("Please select a verified alumnus to nominate.");
      return;
    }

    if (nomJustification.trim().length < 20) {
      setFormError("Citation must be at least 20 characters explaining the alumnus's impact.");
      return;
    }

    try {
      await createNominationMutation.mutateAsync({
        academicYear,
        cellId: userCellId,
        alumniId: nomAlumniId,
        justification: nomJustification.trim(),
      });
      setIsNominateModalOpen(false);
      setNomJustification("");
      setCycleSuccessMsg("Nomination submitted for your cell.");
    } catch (err) {
      setFormError(
        getErrorMessage(err, "Failed to submit nomination. Check quota and window status.")
      );
    }
  };

  // Handle Voting
  const handleCastVote = async () => {
    if (!selectedBallotId) return;
    setVoteErrorMsg(null);
    try {
      await castVoteMutation.mutateAsync({
        nominationId: selectedBallotId,
        academicYear,
      });
      setVoteSuccessMsg("Your official vote has been recorded. Thank you for participating!");
    } catch (err) {
      setVoteErrorMsg(getErrorMessage(err, "Could not cast vote."));
    }
  };

  // Total votes cast across finalists (only computed when votes are visible after result announcement)
  const totalVotesCast = cycle?.votesVisible
    ? shortlist.reduce((acc, curr) => acc + (curr.voteCount ?? 0), 0)
    : 0;

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-slate-800 antialiased flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <AdminSidebar activeNav="awards" />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            {
              label: "Workspace",
              href: isCoordinator ? "/coordinator/dashboard" : "/admin/dashboard",
            },
            { label: "Awards & Honors" },
          ]}
        />

        <main className="flex-1 p-6 sm:p-8 space-y-6 max-w-[1280px] w-full">
          {/* Page Header — consistent dimensions with Admin shell */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  MES IMCC Pune Honors
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-brand-iris border border-brand-iris/20">
                  Academic Session {academicYear}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Annual Alumni Contributor of the Year
              </h1>
              <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                Coordinators nominate outstanding cell contributors, staff cast democratic ballots
                for the top 5 shortlist, and the college administration awards the official
                certificate of honor.
              </p>
            </div>

            {isCoordinator && (
              <div className="flex items-center gap-3 shrink-0">
                {cycle?.canNominate ? (
                  <button
                    onClick={() => {
                      setFormError(null);
                      setIsNominateModalOpen(true);
                    }}
                    disabled={!userCellId || myCellNominationsCount >= 3}
                    title={
                      !userCellId
                        ? "Assign a cell to your coordinator account first"
                        : myCellNominationsCount >= 3
                          ? "Maximum 3 nominations per cell already submitted"
                          : "Submit cell alumni nomination"
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-iris hover:bg-brand-iris/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all shadow-sm shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {myCellNominationsCount >= 3
                        ? "Cell Quota Full (3/3)"
                        : `Nominate Cell Alumnus (${myCellNominationsCount}/3)`}
                    </span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    {cycle?.phase === "NOMINATION_SCHEDULED"
                      ? `Opens ${formatIstDateLabel(cycle.nominationStartAt)}`
                      : isVotingLifecycleStarted
                        ? "Nominations Locked"
                        : "Nominations Closed"}
                  </span>
                )}
              </div>
            )}
          </div>

          {(isCycleError || isNominationsError || isVotingError || isWinnerError) && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {getErrorMessage(
                  cycleErrObj || nominationsErrObj || votingErrObj || winnerErrObj,
                  "Failed to load annual awards data. Please refresh the page."
                )}
              </span>
            </div>
          )}

          {/* Award Cycle Governance Banner (Window Dates, Phase & HOD Controls) */}
          <AwardCycleBanner
            cycle={cycle}
            isLoading={loadingCycle}
            isCoordinator={isCoordinator}
            nominationsCount={nominations.length}
            feedbackSuccess={cycleSuccessMsg}
            feedbackError={cycleErrorMsg}
            onDismissFeedback={() => {
              setCycleSuccessMsg(null);
              setCycleErrorMsg(null);
            }}
            onOpenNominationClick={() => {
              setCycleModalError(null);
              setWindowModalKind("nomination");
            }}
            onExtendNominationClick={() => {
              setCycleModalError(null);
              setExtendModalKind("nomination");
            }}
            onCloseNominationClick={() => {
              setCycleModalError(null);
              setCloseModalKind("nomination");
            }}
            onOpenVotingClick={() => {
              setCycleModalError(null);
              setWindowModalKind("voting");
            }}
            onExtendVotingClick={() => {
              setCycleModalError(null);
              setExtendModalKind("voting");
            }}
            onCloseVotingClick={() => {
              setCycleModalError(null);
              setCloseModalKind("voting");
            }}
            onAnnounceResultClick={() => {
              setCycleModalError(null);
              setAnnounceTiedCandidates([]);
              setIsAnnounceModalOpen(true);
            }}
          />

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
            {[
              {
                id: "NOMINATIONS",
                label: "1. Cell Nominations",
                icon: FileCheck2,
                badge: isVotingLifecycleStarted
                  ? `${nominations.length} · Locked`
                  : `${nominations.length} Nominees`,
              },
              {
                id: "VOTING",
                label: "2. Staff Voting Round",
                icon: Vote,
                badge:
                  cycle?.phase === "COMPLETED"
                    ? "Result Announced"
                    : !isVotingLifecycleStarted
                      ? "Locked"
                      : cycle?.phase === "VOTING_ENDED"
                        ? "Voting Ended"
                        : cycle?.phase === "VOTING_SCHEDULED"
                          ? "Scheduled"
                          : votingStatus?.hasVoted
                            ? "Ballot Cast"
                            : "Voting Open",
              },
              {
                id: "WINNER",
                label: "3. Winner & Certificate",
                icon: Trophy,
                badge: currentWinner ? "Announced" : "Pending",
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: CELL NOMINATIONS (Figma 3314:46554) */}
          {activeTab === "NOMINATIONS" && (
            <div className="space-y-6">
              {/* Quota & Governance Rules Notice */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 leading-relaxed">
                  <span className="font-bold">Nomination Governance:</span> Only{" "}
                  <strong>Cell Coordinators</strong> may submit nominations (up to{" "}
                  <strong>3 alumni contributors per cell</strong> per academic year) while the
                  nomination window is open. The HOD configures window dates, curates the Top 5
                  finalist shortlist, and opens the voting round after the closing date passes.
                </div>
              </div>

              {/* Nominations Table / Grid */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">
                      Submitted Nominations — AY {academicYear}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Review citations submitted by respective IMCC cell coordinators.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isCoordinator && nominations.length > 0 && (
                      <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full">
                        {explicitShortlistIds.length}/5 Shortlisted Finalists
                      </span>
                    )}
                    <span className="text-xs font-medium px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full">
                      {nominations.length} Active Nominations
                    </span>
                  </div>
                </div>

                {loadingNominations ? (
                  <TableSkeleton
                    rows={4}
                    columns={4}
                    showAvatar={false}
                    label="Loading nominations"
                  />
                ) : nominations.length === 0 ? (
                  <div className="p-12 text-center">
                    <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <h4 className="font-medium text-slate-700 text-sm">No nominations yet</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      {isCoordinator
                        ? cycle?.canNominate
                          ? 'Click "Nominate Cell Alumnus" above to submit your cell\'s first nominee.'
                          : "Cell Coordinators can nominate contributors once the HOD opens the nomination window."
                        : "Cell Coordinators submit nominees once the nomination window opens. You can monitor submissions and shortlist finalists here."}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {nominations.map((nom) => (
                      <div
                        key={nom.nominationId}
                        className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-4"
                      >
                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {nom.alumniName}
                            </span>
                            <span className="text-xs text-slate-500">
                              ({nom.program} '{nom.graduationYear})
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                              {nom.cellName}
                            </span>
                            {nom.status === AwardNominationStatus.SHORTLISTED && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                ⭐ Shortlisted Finalist
                              </span>
                            )}
                            {nom.status === AwardNominationStatus.WINNER && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                🏆 Confirmed Winner
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 italic relative">
                            <Quote className="w-3.5 h-3.5 text-slate-300 absolute -top-1 -left-1" />
                            "{nom.justification}"
                          </div>

                          <div className="text-[11px] text-slate-400 flex items-center gap-3">
                            <span>
                              Nominated by: <strong>{nom.nominatorName}</strong>
                            </span>
                            <span>•</span>
                            {cycle?.votesVisible ? (
                              <span className="font-semibold text-slate-600">
                                Votes Received: {nom.voteCount ?? 0}
                              </span>
                            ) : (
                              <span>Votes hidden until result announcement</span>
                            )}
                          </div>
                        </div>

                        {/* Admin Shortlist curation while in nomination phase */}
                        {!isCoordinator && !currentWinner && cycle?.canExtendNomination && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={updateShortlistMutation.isPending}
                              onClick={() => handleToggleShortlist(nom.nominationId)}
                              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                                nom.status === AwardNominationStatus.SHORTLISTED
                                  ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" />
                              {nom.status === AwardNominationStatus.SHORTLISTED
                                ? "Shortlisted Finalist"
                                : "Add to Shortlist"}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: STAFF VOTING ROUND (Figma 3314:46645) */}
          {activeTab === "VOTING" && (
            <div className="space-y-6">
              {/* Voting Instruction / Eligibility Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Vote className="w-5 h-5 text-indigo-600" />
                    <h3 className="font-bold text-slate-900 text-sm">
                      Official Staff Ballot — Session {academicYear}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 max-w-xl">
                    Each college faculty and administration staff member is entitled to cast{" "}
                    <strong>exactly 1 confidential vote</strong> for the Alumni Contributor of the
                    Year from the top 5 shortlisted finalists.
                  </p>
                </div>

                <div className="shrink-0">
                  {votingStatus?.hasVoted ? (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Your Ballot Has Been Cast
                    </div>
                  ) : cycle?.canVote ? (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                      <Vote className="w-4 h-4 text-amber-600" />
                      Ballot Ready to Cast
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold">
                      <Lock className="w-4 h-4 text-slate-500" />
                      {cycle?.phase === "COMPLETED" ? "Voting Closed" : "Voting Not Open Yet"}
                    </div>
                  )}
                </div>
              </div>

              {!cycle?.canVote && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-slate-600">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      {cycle?.phase === "COMPLETED"
                        ? "Voting has concluded and the official winner has been announced on the Leaderboard."
                        : cycle?.phase === "VOTING_ENDED"
                          ? "The voting window has ended. Final tallies remain confidential until the HOD clicks Announce Result."
                          : cycle?.phase === "VOTING_SCHEDULED"
                            ? `Voting is scheduled to open on ${formatIstDateLabel(cycle.votingStartAt)}.`
                            : "Voting window is locked until the nomination window ends or is closed by the HOD."}
                    </span>
                  </div>
                  {!isCoordinator && cycle?.canOpenVoting && nominations.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCycleModalError(null);
                        setWindowModalKind("voting");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0"
                    >
                      <Vote className="w-3.5 h-3.5" />
                      Open Voting Window
                    </button>
                  )}
                  {!isCoordinator && cycle?.canAnnounceResult && (
                    <button
                      type="button"
                      onClick={() => {
                        setCycleModalError(null);
                        setAnnounceTiedCandidates([]);
                        setIsAnnounceModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0"
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      Announce Result
                    </button>
                  )}
                  {cycle?.phase === "COMPLETED" && (
                    <Link
                      to={isCoordinator ? "/coordinator/leaderboard" : "/admin/leaderboard"}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shrink-0"
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      Check Leaderboard
                    </Link>
                  )}
                </div>
              )}

              {voteSuccessMsg && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {voteSuccessMsg}
                </div>
              )}

              {voteErrorMsg && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{voteErrorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVoteErrorMsg(null)}
                    className="font-semibold text-rose-700 hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Shortlist Finalists Ballot Cards (Locked prior to Voting Window) */}
              {!isVotingLifecycleStarted ? (
                <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
                  <Lock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <h4 className="font-medium text-slate-700 text-sm">Voting Window Is Locked</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    {cycle?.phase === "NOMINATION_ENDED"
                      ? "Nominations have ended. Once the HOD opens the voting window with start & end dates, shortlisted finalists will appear here for blind voting."
                      : "The voting round unlocks only after the nomination period finishes."}
                  </p>
                </div>
              ) : shortlist.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
                  <Vote className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <h4 className="font-medium text-slate-700 text-sm">No finalists on ballot yet</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Nominations submitted by Cell Coordinators will appear here once shortlisted for
                    voting.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shortlist.map((candidate) => {
                    const isSelected = selectedBallotId === candidate.nominationId;
                    const isUserVotedForThis =
                      votingStatus?.votedNominationId === candidate.nominationId;
                    const canSelectCard = Boolean(cycle?.canVote && !votingStatus?.hasVoted);
                    const votePercent =
                      totalVotesCast > 0
                        ? Math.round(((candidate.voteCount || 0) / totalVotesCast) * 100)
                        : 0;

                    return (
                      <div
                        key={candidate.nominationId}
                        onClick={() => {
                          if (canSelectCard) {
                            setSelectedBallotId(candidate.nominationId);
                          }
                        }}
                        className={`relative bg-white rounded-xl border p-5 transition-all ${
                          canSelectCard ? "cursor-pointer" : "cursor-default"
                        } ${
                          isSelected
                            ? "border-indigo-600 ring-2 ring-indigo-500/20 shadow-md"
                            : isUserVotedForThis
                              ? "border-emerald-500 bg-emerald-50/20 shadow-sm"
                              : "border-slate-200 hover:border-slate-300 shadow-sm"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm">
                              {candidate.alumniName?.charAt(0) || "A"}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 text-sm">
                                {candidate.alumniName}
                              </div>
                              <div className="text-xs text-slate-500">
                                {candidate.program} Class of {candidate.graduationYear} •{" "}
                                {candidate.cellName}
                              </div>
                            </div>
                          </div>

                          {/* Radio selector */}
                          {canSelectCard && (
                            <div
                              className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                                isSelected
                                  ? "border-indigo-600 bg-indigo-600 text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                            </div>
                          )}

                          {isUserVotedForThis && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Your Vote
                            </span>
                          )}
                        </div>

                        {/* Citation */}
                        <p className="text-xs text-slate-600 mt-3 bg-slate-50 p-2.5 rounded-lg border border-slate-100 italic">
                          "{candidate.justification}"
                        </p>

                        {/* Tally Bar (Blind during voting; revealed once HOD announces result) */}
                        <div className="mt-4 pt-3 border-t border-slate-100">
                          {cycle?.votesVisible ? (
                            <div>
                              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                                <span>Final Staff Votes</span>
                                <span className="font-bold text-slate-700">
                                  {candidate.voteCount ?? 0} votes ({votePercent}%)
                                </span>
                              </div>
                              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                                  style={{ width: `${votePercent}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>
                                Blind ballot — vote counts remain hidden until HOD announces the
                                result
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Voting Action Button */}
              {cycle?.canVote && !votingStatus?.hasVoted && (
                <div className="flex justify-end">
                  <button
                    disabled={!selectedBallotId || castVoteMutation.isPending}
                    onClick={handleCastVote}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-md"
                  >
                    <Vote className="w-4 h-4" />
                    {castVoteMutation.isPending
                      ? "Recording Ballot..."
                      : "Submit Official Staff Vote"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WINNER & CERTIFICATE GENERATION (Figma 3314:46718) */}
          {activeTab === "WINNER" && (
            <div className="space-y-6">
              {currentWinner ? (
                <div className="space-y-6">
                  {/* Winner Crown Card */}
                  <div className="bg-gradient-to-br from-amber-500 via-amber-600 to-amber-700 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white border border-white/30 backdrop-blur-xs">
                        <Trophy className="w-4 h-4 text-amber-200" />
                        Alumni Contributor of the Year Winner
                      </div>
                      <h2 className="text-3xl font-extrabold">{currentWinner.alumniName}</h2>
                      <p className="text-amber-100 text-xs max-w-xl">
                        Awarded for extraordinary dedication to student placement preparation,
                        technology masterclasses, and elevating the reputation of MES IMCC Pune.
                      </p>
                      <div className="flex items-center gap-4 text-xs text-amber-200 pt-2">
                        <span>Program: {currentWinner.program}</span>
                        <span>•</span>
                        <span>Class of {currentWinner.graduationYear}</span>
                        <span>•</span>
                        <span>{currentWinner.cellName}</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 shrink-0">
                      <button
                        onClick={() => window.print()}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-950 font-bold text-xs shadow-md hover:bg-amber-50 transition-all"
                      >
                        <FileCheck2 className="w-4 h-4 text-indigo-600" />
                        Print Digital Certificate
                      </button>
                      <Link
                        to={isCoordinator ? "/coordinator/leaderboard" : "/admin/leaderboard"}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-amber-950/30 text-white border border-white/30 font-semibold text-xs hover:bg-amber-950/50 transition-all"
                      >
                        <Trophy className="w-4 h-4 text-amber-200" />
                        Check Leaderboard
                      </Link>
                    </div>
                  </div>

                  {/* Certificate Direct Preview Embedded */}
                  <div className="bg-white rounded-2xl border-2 border-amber-200/60 p-8 shadow-lg max-w-4xl mx-auto relative overflow-hidden">
                    {/* Decorative Border Frame */}
                    <div className="border-4 border-double border-amber-600/30 p-8 rounded-xl space-y-6 text-center relative bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20">
                      {/* IMCC Crest Header */}
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">
                          Maharashtra Education Society's
                        </div>
                        <h3 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                          Institute of Management and Career Courses (IMCC), Pune
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          (Affiliated to Savitribai Phule Pune University & Approved by AICTE)
                        </p>
                      </div>

                      <div className="w-24 h-0.5 bg-amber-500 mx-auto my-2" />

                      {/* Title */}
                      <div className="space-y-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-3 py-1 rounded-full">
                          Certificate of Excellence
                        </span>
                        <h4 className="text-2xl font-extrabold text-slate-800 pt-2">
                          Annual Alumni Contributor of the Year
                        </h4>
                        <div className="text-xs text-slate-500">Academic Year {academicYear}</div>
                      </div>

                      {/* Recipient */}
                      <div className="py-4 space-y-2">
                        <p className="text-xs text-slate-600 italic">
                          This prestigious award is proudly conferred upon
                        </p>
                        <h2 className="text-3xl font-black text-indigo-950 tracking-wide font-serif">
                          {currentWinner.alumniName}
                        </h2>
                        <p className="text-xs font-medium text-slate-600 max-w-lg mx-auto">
                          In recognition of invaluable leadership, selfless mentorship, and
                          inspiring contribution towards the students and institutional vision of
                          MES IMCC Pune.
                        </p>
                      </div>

                      {/* Signatures & Seal */}
                      <div className="pt-8 flex items-end justify-between border-t border-slate-200 text-xs">
                        <div className="text-left space-y-1">
                          <div className="font-serif italic text-slate-700 font-bold text-sm">
                            {currentUser?.fullName || "College Administration"}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Head of Department / Admin
                          </div>
                          <div className="text-[10px] text-slate-400">MES IMCC, Pune</div>
                        </div>

                        {/* Gold Seal Graphic */}
                        <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-600 bg-amber-50 flex items-center justify-center text-amber-800 text-[9px] font-black uppercase text-center p-1 leading-tight shadow-inner">
                          Official IMCC Seal
                        </div>

                        <div className="text-right space-y-1">
                          <div className="font-serif italic text-slate-700 font-bold text-sm">
                            Director, MES IMCC
                          </div>
                          <div className="text-[10px] text-slate-400">Institutional Authority</div>
                          <div className="text-[10px] text-slate-400">MES IMCC, Pune</div>
                        </div>
                      </div>

                      {/* Certificate ID */}
                      <div className="text-[10px] text-slate-400 tracking-wider">
                        CERTIFICATE ID:{" "}
                        <span className="font-mono font-semibold text-slate-600">
                          MES-IMCC-AWARD-{academicYear.replace("/", "-")}-01
                        </span>{" "}
                        • VERIFIED BY ALMALINK LEDGER
                      </div>
                    </div>

                    {/* Print / Download Controls */}
                    <div className="mt-6 flex items-center justify-end gap-3">
                      <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print Certificate
                      </button>
                      <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save as PDF
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
                  <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <h4 className="font-medium text-slate-700 text-sm">No Result Announced Yet</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Once the voting window ends, the HOD clicks Announce Result to publish the
                    winner on the Leaderboard, notify all staff, and generate the certificate.
                  </p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Nomination Form Modal (Cell Coordinator Only) */}
      {isCoordinator && isNominateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Nominate Alumnus for Annual Honors
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cell Coordinators may nominate up to 3 contributors per session.
                </p>
              </div>
              <button
                onClick={() => setIsNominateModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleNominationSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                  {formError}
                </div>
              )}

              {/* Assigned Cell (Read-Only for Coordinator) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nominating Cell
                </label>
                <div className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 font-semibold">
                  {userCellName}
                </div>
              </div>

              {/* Select Alumnus */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Candidate Alumnus
                </label>
                <select
                  value={nomAlumniId}
                  onChange={(e) => setNomAlumniId(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {verifiedAlumni.length > 0 ? (
                    verifiedAlumni.map((a) => (
                      <option key={a.alumniId} value={a.alumniId}>
                        {a.fullName} ({a.program} &apos;{String(a.graduationYear).slice(-2)}) —{" "}
                        {a.totalPoints} pts
                      </option>
                    ))
                  ) : (
                    <option value={0} disabled>
                      No verified alumni found
                    </option>
                  )}
                </select>
              </div>

              {/* Justification / Citation */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Citation & Justification (Min 20 characters)
                </label>
                <textarea
                  value={nomJustification}
                  onChange={(e) => setNomJustification(e.target.value)}
                  rows={4}
                  placeholder="Detail the alumnus's impact on IMCC students, sessions conducted, student placement guidance, or code contest judging..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNominateModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createNominationMutation.isPending}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  {createNominationMutation.isPending ? "Submitting..." : "Submit Nomination"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HOD Governance Modals */}
      <OpenWindowDatesModal
        isOpen={windowModalKind !== null}
        kind={windowModalKind ?? "nomination"}
        academicYear={academicYear}
        initialStartAt={
          windowModalKind === "voting" ? cycle?.votingStartAt : cycle?.nominationStartAt
        }
        initialEndAt={windowModalKind === "voting" ? cycle?.votingEndAt : cycle?.nominationEndAt}
        isEditing={
          windowModalKind === "voting"
            ? cycle?.phase === "VOTING_SCHEDULED" || cycle?.phase === "VOTING_OPEN"
            : cycle?.phase === "NOMINATION_SCHEDULED" || cycle?.phase === "NOMINATION_OPEN"
        }
        nominations={nominations}
        isSubmitting={
          windowModalKind === "voting"
            ? openVotingMutation.isPending
            : openNominationMutation.isPending
        }
        error={cycleModalError}
        onClose={() => setWindowModalKind(null)}
        onSubmit={handleWindowDatesSubmit}
      />

      <ExtendWindowModal
        isOpen={extendModalKind !== null}
        kind={extendModalKind ?? "nomination"}
        academicYear={academicYear}
        currentEndAt={extendModalKind === "voting" ? cycle?.votingEndAt : cycle?.nominationEndAt}
        wasClosedEarly={
          extendModalKind === "voting"
            ? Boolean(cycle?.votingClosedAt)
            : Boolean(cycle?.nominationClosedAt)
        }
        isSubmitting={
          extendModalKind === "voting"
            ? extendVotingMutation.isPending
            : extendNominationMutation.isPending
        }
        error={cycleModalError}
        onClose={() => setExtendModalKind(null)}
        onSubmit={handleExtendWindowSubmit}
      />

      <CloseWindowModal
        isOpen={closeModalKind !== null}
        kind={closeModalKind ?? "nomination"}
        academicYear={academicYear}
        isSubmitting={
          closeModalKind === "voting"
            ? closeVotingMutation.isPending
            : closeNominationMutation.isPending
        }
        error={cycleModalError}
        onClose={() => setCloseModalKind(null)}
        onConfirm={handleCloseWindowConfirm}
      />

      <AnnounceResultModal
        isOpen={isAnnounceModalOpen}
        academicYear={academicYear}
        tiedCandidates={announceTiedCandidates}
        isSubmitting={announceResultMutation.isPending}
        error={cycleModalError}
        onClose={() => {
          setIsAnnounceModalOpen(false);
          setAnnounceTiedCandidates([]);
        }}
        onSubmit={handleAnnounceResultSubmit}
      />
    </div>
  );
};

export default AwardsManagementPage;
