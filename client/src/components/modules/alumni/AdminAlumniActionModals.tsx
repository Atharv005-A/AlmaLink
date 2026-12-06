import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Edit3, Award, UserX, UserCheck, AlertCircle } from "lucide-react";
import type { AlumniDetail } from "@/api/alumni-directory.api";

interface EditModalProps {
  open: boolean;
  profile: AlumniDetail;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    fullName: string;
    phone: string;
    program: string;
    graduationYear: number;
    organization: string;
    designation: string;
    industry: string;
    linkedinUrl: string;
    availability: string;
  }) => Promise<void>;
}

export const EditAlumniProfileModal: React.FC<EditModalProps> = ({
  open,
  profile,
  isSaving,
  error,
  onClose,
  onSubmit,
}) => {
  const [fullName, setFullName] = useState(profile.fullName || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [program, setProgram] = useState(profile.program || "");
  const [graduationYear, setGraduationYear] = useState(String(profile.graduationYear || 2024));
  const [organization, setOrganization] = useState(profile.organization || "");
  const [designation, setDesignation] = useState(profile.designation || "");
  const [industry, setIndustry] = useState(profile.industry || "");
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl || "");
  const [availability, setAvailability] = useState(profile.availability || "");

  useEffect(() => {
    if (!open) return;
    setFullName(profile.fullName || "");
    setPhone(profile.phone || "");
    setProgram(profile.program || "");
    setGraduationYear(String(profile.graduationYear || 2024));
    setOrganization(profile.organization || "");
    setDesignation(profile.designation || "");
    setIndustry(profile.industry || "");
    setLinkedinUrl(profile.linkedinUrl || "");
    setAvailability(profile.availability || "");
  }, [open, profile]);

  if (!open || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      fullName: fullName.trim(),
      phone: phone.trim(),
      program: program.trim(),
      graduationYear: Number(graduationYear),
      organization: organization.trim(),
      designation: designation.trim(),
      industry: industry.trim(),
      linkedinUrl: linkedinUrl.trim(),
      availability: availability.trim(),
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => !isSaving && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-brand-iris/10 text-brand-iris flex items-center justify-center">
              <Edit3 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Edit Alumnus Profile</h3>
              <p className="text-xs text-slate-500">
                Update official directory details for {profile.fullName}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Mobile (10 digits)</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Program</label>
              <input
                type="text"
                required
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Graduation Year</label>
              <input
                type="number"
                required
                min={1980}
                max={new Date().getFullYear()}
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Organization</label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Designation</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Industry</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Availability</label>
              <input
                type="text"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">LinkedIn URL</label>
            <input
              type="text"
              placeholder="https://www.linkedin.com/in/..."
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-brand-iris text-white font-semibold hover:bg-brand-iris/90 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

interface PointsModalProps {
  open: boolean;
  participations: AlumniDetail["participations"];
  initialParticipationId: number | null;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    participationId: number;
    newPoints: number;
    reason: string;
  }) => Promise<void>;
}

export const AdjustAlumniPointsModal: React.FC<PointsModalProps> = ({
  open,
  participations,
  initialParticipationId,
  isSaving,
  error,
  onClose,
  onSubmit,
}) => {
  const [selectedId, setSelectedId] = useState<number>(
    initialParticipationId ?? participations[0]?.participationId ?? 0
  );
  const [newPoints, setNewPoints] = useState<string>("0");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) return;
    const defaultId = initialParticipationId ?? participations[0]?.participationId ?? 0;
    setSelectedId(defaultId);
    const matched = participations.find((p) => p.participationId === defaultId);
    setNewPoints(String(matched?.pointsAwarded ?? 0));
    setReason("");
  }, [open, initialParticipationId, participations]);

  if (!open || typeof document === "undefined") return null;

  const selectedRecord = participations.find((p) => p.participationId === selectedId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    await onSubmit({
      participationId: selectedId,
      newPoints: Number(newPoints),
      reason: reason.trim(),
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => !isSaving && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Adjust Contribution Points</h3>
              <p className="text-xs text-slate-500">
                All adjustments are recorded in the Audit Log.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {participations.length === 0 ? (
          <div className="space-y-4 text-xs text-slate-600">
            <p>
              This alumnus does not have any recorded activity participations yet. Record event
              attendance in a cell activity first before adjusting score entries.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Participation Record
              </label>
              <select
                value={selectedId}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setSelectedId(nextId);
                  const found = participations.find((p) => p.participationId === nextId);
                  setNewPoints(String(found?.pointsAwarded ?? 0));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-brand-iris focus:outline-hidden"
              >
                {participations.map((p) => (
                  <option key={p.participationId} value={p.participationId}>
                    {p.activityTitle} (Currently {p.pointsAwarded} pts)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                New Points Score{" "}
                {selectedRecord ? `(previous: ${selectedRecord.pointsAwarded} pts)` : ""}
              </label>
              <input
                type="number"
                required
                min={0}
                max={1000}
                value={newPoints}
                onChange={(e) => setNewPoints(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden font-mono"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Mandatory Audit Reason *
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                placeholder="Explain why this score is being modified (e.g., Keynote panel bonus or scoring correction)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-50"
              >
                {isSaving ? "Updating..." : "Apply Points Adjustment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

interface StatusModalProps {
  open: boolean;
  fullName: string;
  currentStatus: string;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (payload: { status: "ACTIVE" | "ARCHIVED"; reason?: string }) => Promise<void>;
}

export const ToggleAlumniStatusModal: React.FC<StatusModalProps> = ({
  open,
  fullName,
  currentStatus,
  isSaving,
  error,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState("");
  const isArchived = currentStatus === "ARCHIVED";
  const nextStatus: "ACTIVE" | "ARCHIVED" = isArchived ? "ACTIVE" : "ARCHIVED";

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => !isSaving && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                isArchived
                  ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                  : "bg-rose-50 text-rose-600 border border-rose-200"
              }`}
            >
              {isArchived ? <UserCheck className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isArchived ? "Reactivate Account?" : "Deactivate Account?"}
              </h3>
              <p className="text-xs text-slate-500">{fullName}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {isArchived
            ? "Restores login access and directory visibility for this alumnus."
            : "Blocks login and archives this alumnus from active invitations until reactivated."}
        </p>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-1 text-xs">
          <label className="font-semibold text-slate-700 block">Note / Reason (optional)</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Record an administrative note..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-brand-iris focus:outline-hidden"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onConfirm({ status: nextStatus, reason: reason.trim() || undefined })}
            className={`px-4 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-50 ${
              isArchived ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {isSaving ? "Saving..." : isArchived ? "Reactivate" : "Deactivate"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
