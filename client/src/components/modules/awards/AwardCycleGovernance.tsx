import React, { useEffect, useState } from "react";
import {
  AwardCycleDTO,
  AwardCyclePhase,
  AwardNominationDTO,
  AwardNominationStatus,
} from "@almalink/shared";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Send,
  Trophy,
  Vote,
  X,
  XCircle,
} from "lucide-react";

/**
 * Returns today's calendar date formatted as YYYY-MM-DD in Asia/Kolkata (IST).
 */
export function getTodayIstIsoDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Adds a positive or negative number of calendar days to a YYYY-MM-DD string.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Formats an ISO timestamp into a readable IST calendar date (e.g. 13 Dec 2026).
 */
export function formatIstDateLabel(isoString?: string | null): string {
  if (!isoString) return "Not set";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

const PHASE_BADGE_STYLES: Record<
  AwardCyclePhase,
  { label: string; badgeClass: string; borderClass: string }
> = {
  NOT_CONFIGURED: {
    label: "Nomination Window Not Opened",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    borderClass: "border-slate-200 bg-white",
  },
  NOMINATION_SCHEDULED: {
    label: "Nominations Scheduled",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    borderClass: "border-sky-200 bg-sky-50/30",
  },
  NOMINATION_OPEN: {
    label: "Nominations Open",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    borderClass: "border-emerald-200 bg-emerald-50/30",
  },
  NOMINATION_ENDED: {
    label: "Nominations Closed",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    borderClass: "border-amber-200 bg-amber-50/40",
  },
  VOTING_SCHEDULED: {
    label: "Voting Window Scheduled",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    borderClass: "border-sky-200 bg-sky-50/30",
  },
  VOTING_OPEN: {
    label: "Voting Open (Confidential)",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    borderClass: "border-indigo-200 bg-indigo-50/30",
  },
  VOTING_ENDED: {
    label: "Voting Window Closed",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    borderClass: "border-amber-200 bg-amber-50/40",
  },
  COMPLETED: {
    label: "Result Announced",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    borderClass: "border-emerald-200 bg-white",
  },
};

function getPhaseDescription(
  cycle: AwardCycleDTO | undefined,
  isCoordinator: boolean,
  nominationsCount: number
): string {
  if (!cycle || cycle.phase === "NOT_CONFIGURED") {
    return isCoordinator
      ? "Nominations have not been opened yet. Voting stays locked until the HOD opens and completes the nomination window."
      : "Open the nomination window with a start and end date so Cell Coordinators receive an email invitation. Voting remains locked until nominations finish.";
  }

  switch (cycle.phase) {
    case "NOMINATION_SCHEDULED":
      return isCoordinator
        ? `Nomination submissions open on ${formatIstDateLabel(cycle.nominationStartAt)} and close on ${formatIstDateLabel(cycle.nominationEndAt)}. Voting is locked until nominations end.`
        : `Scheduled to open on ${formatIstDateLabel(cycle.nominationStartAt)}. You can edit dates, extend the deadline, or close the window.`;
    case "NOMINATION_OPEN":
      return isCoordinator
        ? `Nominations are open until ${formatIstDateLabel(cycle.nominationEndAt)}. Submit up to 3 alumni contributors for your assigned cell.`
        : `Coordinators can submit nominations until ${formatIstDateLabel(cycle.nominationEndAt)}. Close the window now or wait for the closing date before opening voting.`;
    case "NOMINATION_ENDED":
      return isCoordinator
        ? "The nomination window has closed. Waiting for the HOD to either extend nominations or open the voting window."
        : nominationsCount === 0
          ? "Nominations have ended with 0 submissions. Extend the nomination closing date so coordinators can nominate alumni."
          : "Nominations have ended. You can extend the nomination date OR open the voting window (which permanently locks nominations).";
    case "VOTING_SCHEDULED":
      return isCoordinator
        ? `Nominations are locked. The blind voting window opens on ${formatIstDateLabel(cycle.votingStartAt)} and closes on ${formatIstDateLabel(cycle.votingEndAt)}.`
        : `Nominations are locked. Voting opens on ${formatIstDateLabel(cycle.votingStartAt)} (tallies remain hidden until result announcement).`;
    case "VOTING_OPEN":
      return `Nominations are permanently locked. Staff voting is open until ${formatIstDateLabel(cycle.votingEndAt)} — vote counts stay hidden from everyone until results are announced.`;
    case "VOTING_ENDED":
      return isCoordinator
        ? "The voting window has closed. Vote tallies remain confidential until the HOD announces the result."
        : "The voting window has closed. Extend the voting deadline or click Announce Result to publish the winner on the Leaderboard and notify all staff.";
    case "COMPLETED":
      return "Voting is closed and the official Alumni Contributor of the Year result has been announced on the Leaderboard.";
  }
}

interface ModalFrameProps {
  title: string;
  subtitle: string;
  error: string | null;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalFrame: React.FC<ModalFrameProps> = ({ title, subtitle, error, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
    <div className="bg-white rounded-2xl max-w-lg w-full flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div>
          <h3 className="font-bold text-slate-900 text-base">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-6 space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {children}
      </div>
    </div>
  </div>
);

interface AwardCycleBannerProps {
  cycle: AwardCycleDTO | undefined;
  isLoading: boolean;
  isCoordinator: boolean;
  nominationsCount: number;
  feedbackSuccess: string | null;
  feedbackError: string | null;
  onDismissFeedback: () => void;
  onOpenNominationClick: () => void;
  onExtendNominationClick: () => void;
  onCloseNominationClick: () => void;
  onOpenVotingClick: () => void;
  onExtendVotingClick: () => void;
  onCloseVotingClick: () => void;
  onAnnounceResultClick: () => void;
}

export const AwardCycleBanner: React.FC<AwardCycleBannerProps> = ({
  cycle,
  isLoading,
  isCoordinator,
  nominationsCount,
  feedbackSuccess,
  feedbackError,
  onDismissFeedback,
  onOpenNominationClick,
  onExtendNominationClick,
  onCloseNominationClick,
  onOpenVotingClick,
  onExtendVotingClick,
  onCloseVotingClick,
  onAnnounceResultClick,
}) => {
  const phase: AwardCyclePhase = cycle?.phase ?? "NOT_CONFIGURED";
  const style = PHASE_BADGE_STYLES[phase];
  const isNominationLocked =
    phase === "VOTING_SCHEDULED" ||
    phase === "VOTING_OPEN" ||
    phase === "VOTING_ENDED" ||
    phase === "COMPLETED";

  return (
    <div className="space-y-3">
      {feedbackSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackSuccess}</span>
          </div>
          <button
            type="button"
            onClick={onDismissFeedback}
            className="font-semibold text-emerald-700 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {feedbackError && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{feedbackError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissFeedback}
            className="font-semibold text-rose-700 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className={`rounded-xl border p-5 shadow-sm transition-colors ${style.borderClass}`}>
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${style.badgeClass}`}
              >
                {phase === "VOTING_OPEN" || phase === "VOTING_SCHEDULED" ? (
                  <Vote className="w-3.5 h-3.5" />
                ) : phase === "COMPLETED" ? (
                  <Trophy className="w-3.5 h-3.5" />
                ) : phase === "NOT_CONFIGURED" ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                {isLoading ? "Checking Award Cycle..." : style.label}
              </span>

              {cycle?.nominationStartAt && cycle?.nominationEndAt && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                  {isNominationLocked ? (
                    <Lock className="w-3 h-3 text-slate-400" />
                  ) : (
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  Nominations: {formatIstDateLabel(cycle.nominationStartAt)} —{" "}
                  {cycle.nominationClosedAt
                    ? `Closed ${formatIstDateLabel(cycle.nominationClosedAt)}`
                    : formatIstDateLabel(cycle.nominationEndAt)}
                  {isNominationLocked ? " (Locked)" : ""}
                </span>
              )}

              {cycle?.votingStartAt && cycle?.votingEndAt && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 bg-white px-2.5 py-0.5 rounded-full border border-indigo-200">
                  <Vote className="w-3.5 h-3.5 text-indigo-500" />
                  Voting: {formatIstDateLabel(cycle.votingStartAt)} —{" "}
                  {cycle.votingClosedAt
                    ? `Closed ${formatIstDateLabel(cycle.votingClosedAt)}`
                    : formatIstDateLabel(cycle.votingEndAt)}
                </span>
              )}

              {cycle?.openedByName && (
                <span className="text-[11px] text-slate-500">
                  Managed by <strong>{cycle.openedByName}</strong>
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              {getPhaseDescription(cycle, isCoordinator, nominationsCount)}
            </p>
          </div>

          {!isCoordinator && !isLoading && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {phase === "NOT_CONFIGURED" && (
                <button
                  type="button"
                  onClick={onOpenNominationClick}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-iris hover:bg-brand-iris/90 text-white font-semibold text-xs shadow-sm transition-all"
                >
                  <Mail className="w-4 h-4" />
                  <span>Open Nomination Window</span>
                </button>
              )}

              {(phase === "NOMINATION_SCHEDULED" || phase === "NOMINATION_OPEN") && (
                <>
                  <button
                    type="button"
                    onClick={onOpenNominationClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Edit Dates</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExtendNominationClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-sm transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Extend Deadline</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCloseNominationClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Close Nomination Window</span>
                  </button>
                </>
              )}

              {phase === "NOMINATION_ENDED" && (
                <>
                  <button
                    type="button"
                    onClick={onExtendNominationClick}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 font-semibold text-xs transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Extend Nomination Date</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenVotingClick}
                    disabled={nominationsCount === 0}
                    title={
                      nominationsCount === 0
                        ? "Wait for at least one coordinator nomination before opening voting"
                        : "Set voting dates, confirm finalists, and open blind voting"
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs shadow-sm transition-colors"
                  >
                    <Vote className="w-3.5 h-3.5" />
                    <span>Open Voting Window</span>
                  </button>
                </>
              )}

              {(phase === "VOTING_SCHEDULED" || phase === "VOTING_OPEN") && (
                <>
                  <button
                    type="button"
                    onClick={onOpenVotingClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Edit Voting Dates</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExtendVotingClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-sm transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Extend Voting Date</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCloseVotingClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Close Voting Window</span>
                  </button>
                </>
              )}

              {phase === "VOTING_ENDED" && (
                <>
                  <button
                    type="button"
                    onClick={onExtendVotingClick}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 font-semibold text-xs transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Extend Voting Date</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAnnounceResultClick}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm transition-colors"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Announce Result</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface OpenWindowDatesModalProps {
  isOpen: boolean;
  kind: "nomination" | "voting";
  academicYear: string;
  initialStartAt?: string | null;
  initialEndAt?: string | null;
  isEditing?: boolean;
  nominations?: AwardNominationDTO[];
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    academicYear: string;
    startDate: string;
    endDate: string;
    shortlistNominationIds?: number[];
    message?: string;
  }) => Promise<void>;
}

export const OpenWindowDatesModal: React.FC<OpenWindowDatesModalProps> = ({
  isOpen,
  kind,
  academicYear,
  initialStartAt,
  initialEndAt,
  isEditing = false,
  nominations = [],
  isSubmitting,
  error,
  onClose,
  onSubmit,
}) => {
  const todayIst = getTodayIstIsoDate();
  const [startDate, setStartDate] = useState(todayIst);
  const [endDate, setEndDate] = useState(addDaysToIsoDate(todayIst, 7));
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const showShortlistPicker = kind === "voting" && !isEditing && nominations.length > 0;

  useEffect(() => {
    if (!isOpen) return;
    const defaultStart = initialStartAt ? initialStartAt.slice(0, 10) : todayIst;
    const defaultEnd = initialEndAt ? initialEndAt.slice(0, 10) : addDaysToIsoDate(defaultStart, 7);
    setStartDate(defaultStart);
    setEndDate(defaultEnd < defaultStart ? defaultStart : defaultEnd);

    if (showShortlistPicker) {
      const preShortlisted = nominations
        .filter((n) => n.status === AwardNominationStatus.SHORTLISTED)
        .map((n) => n.nominationId)
        .slice(0, 5);
      setSelectedIds(
        preShortlisted.length > 0
          ? preShortlisted
          : nominations.slice(0, 5).map((n) => n.nominationId)
      );
    }

    setMessage("");
    setLocalError(null);
  }, [isOpen, initialStartAt, initialEndAt, todayIst, showShortlistPicker, nominations]);

  if (!isOpen) return null;

  const isVoting = kind === "voting";
  const label = isVoting ? "Voting" : "Nomination";

  const toggleCandidate = (nominationId: number) => {
    setLocalError(null);
    setSelectedIds((prev) => {
      if (prev.includes(nominationId)) {
        return prev.filter((id) => id !== nominationId);
      }
      if (prev.length >= 5) {
        setLocalError("Shortlist cannot exceed 5 finalists for the voting ballot.");
        return prev;
      }
      return [...prev, nominationId];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!startDate || !endDate) {
      setLocalError(`Please choose both a ${label.toLowerCase()} start date and end date.`);
      return;
    }
    if (endDate < startDate) {
      setLocalError(`${label} end date must be on or after the start date.`);
      return;
    }
    if (showShortlistPicker && selectedIds.length === 0) {
      setLocalError("Select at least 1 finalist before opening the voting window.");
      return;
    }

    await onSubmit({
      academicYear,
      startDate,
      endDate,
      shortlistNominationIds: showShortlistPicker ? selectedIds : undefined,
      message: message.trim() || undefined,
    });
  };

  return (
    <ModalFrame
      title={isEditing ? `Edit ${label} Window Dates` : `Open ${label} Window`}
      subtitle={
        isVoting
          ? `Set voting dates for AY ${academicYear}. Opening voting locks nominations permanently and emails Cell Coordinators.`
          : `Set nomination dates for AY ${academicYear}. All active Cell Coordinators will receive an email notification.`
      }
      error={localError || error}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {label} Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (endDate < e.target.value) setEndDate(e.target.value);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {label} End Date
            </label>
            <input
              type="date"
              value={endDate}
              min={startDate > todayIst ? startDate : todayIst}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
        </div>

        {showShortlistPicker && (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
              <span>Select Finalists for Blind Ballot</span>
              <span>{selectedIds.length} / 5 selected</span>
            </div>
            {nominations.map((nom) => {
              const checked = selectedIds.includes(nom.nominationId);
              return (
                <label
                  key={nom.nominationId}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? "bg-indigo-50/50 border-indigo-300"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100/70"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCandidate(nom.nominationId)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900">
                      {nom.alumniName}{" "}
                      <span className="font-normal text-slate-500">({nom.cellName})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{nom.justification}</div>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Message to Cell Coordinators (Optional)
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder={
              isVoting
                ? "e.g., Blind voting is open — submit your vote before the deadline."
                : "e.g., Please nominate top alumni contributors with verified impact metrics."
            }
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            {isSubmitting
              ? "Saving & Emailing..."
              : isEditing
                ? `Save ${label} Dates`
                : `Open ${label} Window`}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
};

interface ExtendWindowModalProps {
  isOpen: boolean;
  kind: "nomination" | "voting";
  academicYear: string;
  currentEndAt?: string | null;
  wasClosedEarly?: boolean;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    academicYear: string;
    newEndAt: string;
    message?: string;
  }) => Promise<void>;
}

export const ExtendWindowModal: React.FC<ExtendWindowModalProps> = ({
  isOpen,
  kind,
  academicYear,
  currentEndAt,
  wasClosedEarly = false,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}) => {
  const todayIst = getTodayIstIsoDate();
  const baseDate =
    !wasClosedEarly && currentEndAt && currentEndAt.slice(0, 10) >= todayIst
      ? currentEndAt.slice(0, 10)
      : todayIst;
  const minAllowedDate = wasClosedEarly
    ? addDaysToIsoDate(todayIst, 1)
    : addDaysToIsoDate(baseDate, 1);

  const [newEndDate, setNewEndDate] = useState(addDaysToIsoDate(baseDate, 5));
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNewEndDate(addDaysToIsoDate(baseDate, 5));
    setMessage("");
    setLocalError(null);
  }, [isOpen, baseDate]);

  if (!isOpen) return null;

  const label = kind === "voting" ? "Voting" : "Nomination";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (newEndDate < minAllowedDate) {
      setLocalError("Extended closing date must keep the window open past today.");
      return;
    }
    await onSubmit({
      academicYear,
      newEndAt: newEndDate,
      message: message.trim() || undefined,
    });
  };

  return (
    <ModalFrame
      title={`Extend ${label} Closing Date`}
      subtitle={`Current closing date: ${formatIstDateLabel(currentEndAt)}. Coordinators will be notified by email.`}
      error={localError || error}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            New {label} End Date
          </label>
          <input
            type="date"
            value={newEndDate}
            min={minAllowedDate}
            onChange={(e) => setNewEndDate(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Note to Cell Coordinators (Optional)
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder={`e.g., Extending ${label.toLowerCase()} closing date by 5 days.`}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            {isSubmitting ? "Extending & Emailing..." : `Extend ${label} Date`}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
};

interface CloseWindowModalProps {
  isOpen: boolean;
  kind: "nomination" | "voting";
  academicYear: string;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (payload: { academicYear: string; message?: string }) => Promise<void>;
}

export const CloseWindowModal: React.FC<CloseWindowModalProps> = ({
  isOpen,
  kind,
  academicYear,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}) => {
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (isOpen) setMessage("");
  }, [isOpen]);

  if (!isOpen) return null;

  const isVoting = kind === "voting";
  const label = isVoting ? "Voting Window" : "Nomination Window";

  return (
    <ModalFrame
      title={`Close ${label}`}
      subtitle={
        isVoting
          ? "Ends staff voting immediately so you can announce the result (or extend voting later)."
          : "Stops new coordinator submissions immediately and unlocks opening the voting window."
      }
      error={error}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed">
          {isVoting
            ? "Once closed, no additional ballots can be cast unless you extend the voting closing date. Vote counts remain hidden until you click Announce Result."
            : "Once closed, Cell Coordinators cannot submit new nominations unless you extend the nomination closing date."}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Closure Note for Cell Coordinators (Optional)
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder="Optional message included in the notification email..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onConfirm({ academicYear, message: message.trim() || undefined })}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm"
          >
            <XCircle className="w-3.5 h-3.5" />
            {isSubmitting ? "Closing..." : `Close ${label}`}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
};

interface AnnounceResultModalProps {
  isOpen: boolean;
  academicYear: string;
  tiedCandidates: AwardNominationDTO[];
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    academicYear: string;
    winnerNominationId?: number;
    message?: string;
  }) => Promise<void>;
}

export const AnnounceResultModal: React.FC<AnnounceResultModalProps> = ({
  isOpen,
  academicYear,
  tiedCandidates,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}) => {
  const [selectedTieId, setSelectedTieId] = useState<number | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTieId(tiedCandidates[0]?.nominationId);
    setMessage("");
    setLocalError(null);
  }, [isOpen, tiedCandidates]);

  if (!isOpen) return null;

  const isTieBreak = tiedCandidates.length > 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (isTieBreak && !selectedTieId) {
      setLocalError("Choose one of the tied finalists to announce as the winner.");
      return;
    }
    await onSubmit({
      academicYear,
      winnerNominationId: isTieBreak ? selectedTieId : undefined,
      message: message.trim() || undefined,
    });
  };

  return (
    <ModalFrame
      title={`Announce Award Result — AY ${academicYear}`}
      subtitle="Crowns the top vote-getter, publishes the winner on the Leaderboard, and notifies all staff."
      error={localError || error}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
          <Trophy className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 leading-relaxed">
            {isTieBreak
              ? "The voting tally ended in a tie among the top finalists below. Choose the winner to publish the official result:"
              : "Publishing the result reveals the final vote counts, generates the winner's certificate, highlights them on the Leaderboard, and notifies every HOD and Coordinator."}
          </div>
        </div>

        {isTieBreak && (
          <div className="space-y-2">
            {tiedCandidates.map((cand) => (
              <label
                key={cand.nominationId}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  selectedTieId === cand.nominationId
                    ? "bg-indigo-50/60 border-indigo-400"
                    : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <input
                  type="radio"
                  name="tieBreakWinner"
                  checked={selectedTieId === cand.nominationId}
                  onChange={() => setSelectedTieId(cand.nominationId)}
                  className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-900">{cand.alumniName}</div>
                  <div className="text-slate-500">
                    {cand.cellName} • {cand.program} &apos;{cand.graduationYear}
                  </div>
                </div>
              </label>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Congratulatory Note for Staff Announcement (Optional)
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder="e.g., Congratulations to our alumnus for extraordinary mentorship this session!"
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm"
          >
            <Trophy className="w-3.5 h-3.5" />
            {isSubmitting
              ? "Announcing & Notifying Staff..."
              : isTieBreak
                ? "Announce Selected Winner"
                : "Announce Result & Notify Everyone"}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
};
