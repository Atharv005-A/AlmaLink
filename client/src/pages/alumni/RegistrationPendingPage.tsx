import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { alumniResubmitSchema, type AlumniResubmitInput } from "@almalink/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authApi } from "@/api/auth.api";
import { getStoredUser, updateStoredUser } from "@/lib/auth-storage";
import { getErrorMessage } from "@/lib/utils";
import {
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Pencil,
  Send,
} from "lucide-react";

interface PendingLocationState {
  referenceId?: string;
  fullName?: string;
  email?: string;
  program?: string;
  graduationYear?: number;
  submittedAt?: string;
}

export const RegistrationPendingPage: React.FC = () => {
  const location = useLocation();
  const state = (location.state as PendingLocationState) || {};
  const currentYear = new Date().getFullYear();
  const graduationYears = Array.from({ length: currentYear - 1985 + 1 }, (_, i) => currentYear - i);

  // Try to retrieve user details from route state, or active storage fallback
  const storedUser =
    getStoredUser<{
      fullName?: string;
      email?: string;
      phone?: string | null;
      program?: string | null;
      graduationYear?: number | null;
    }>() || {};

  const [displayFullName, setDisplayFullName] = useState<string>(
    state.fullName || storedUser.fullName || "Alumnus"
  );
  const firstName = displayFullName.trim().split(" ")[0] || "Alumnus";
  const email = state.email || storedUser.email || "";
  const [referenceId, setReferenceId] = useState<string>(state.referenceId || "");
  const [submittedAtIso, setSubmittedAtIso] = useState<string | null>(state.submittedAt || null);

  // Verification status state: defaults to PENDING
  const [verificationStatus, setVerificationStatus] = useState<string>("PENDING");
  const [verificationNote, setVerificationNote] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);

  // Self-service Edit & Resubmit states when verificationStatus === "CHANGES_REQUESTED"
  const [showResubmitForm, setShowResubmitForm] = useState(false);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [resubmitSuccess, setResubmitSuccess] = useState<string | null>(null);
  const [isResubmitting, setIsResubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AlumniResubmitInput>({
    resolver: zodResolver(alumniResubmitSchema),
    defaultValues: {
      fullName: state.fullName || storedUser.fullName || "",
      phone: storedUser.phone || "",
      program: state.program || storedUser.program || "MCA",
      graduationYear: state.graduationYear || storedUser.graduationYear || currentYear - 2,
      enrollmentNo: "",
      note: "",
    },
  });

  // Format submission timestamp cleanly
  const submissionDate = submittedAtIso
    ? new Date(submittedAtIso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  // Real-time status polling
  const checkStatus = useCallback(async () => {
    if (!email && !referenceId) return;
    setIsChecking(true);
    try {
      const res = await authApi.checkRegistrationStatus({
        referenceId: referenceId.startsWith("AL-") ? referenceId : undefined,
        email: email || undefined,
      });

      if (res && res.verificationStatus) {
        setVerificationStatus(res.verificationStatus);
        setDisplayFullName((prev) => res.fullName || prev);
        if (res.referenceId) {
          setReferenceId(res.referenceId);
        }
        if (res.submittedAt) {
          setSubmittedAtIso(res.submittedAt);
        }
        setVerificationNote(res.verificationNote || null);

        if (!showResubmitForm) {
          reset({
            fullName: res.fullName || "",
            phone: res.phone || storedUser.phone || "",
            program: res.program || "MCA",
            graduationYear: res.graduationYear || currentYear - 2,
            enrollmentNo: res.enrollmentNo || "",
            note: "",
          });
        }

        updateStoredUser((parsed) =>
          parsed.email?.toLowerCase() === res.email?.toLowerCase()
            ? {
                ...parsed,
                fullName: res.fullName || parsed.fullName,
                alumniVerificationStatus: res.verificationStatus,
              }
            : parsed
        );
      }
    } catch {
      // Ignore polling errors
    } finally {
      setIsChecking(false);
    }
  }, [email, referenceId, showResubmitForm]);

  useEffect(() => {
    checkStatus();
    // Poll every 4 seconds unless the user is actively editing the resubmission form
    if (showResubmitForm) return;
    const interval = setInterval(checkStatus, 4000);
    return () => clearInterval(interval);
  }, [checkStatus, showResubmitForm]);

  const handleResubmit = async (data: AlumniResubmitInput) => {
    setIsResubmitting(true);
    setResubmitError(null);
    setResubmitSuccess(null);
    try {
      const updated = await authApi.resubmitRegistration(data);
      setVerificationStatus(updated.verificationStatus);
      setVerificationNote(updated.verificationNote || null);
      setDisplayFullName(updated.fullName);
      if (updated.referenceId) setReferenceId(updated.referenceId);
      if (updated.submittedAt) setSubmittedAtIso(updated.submittedAt);
      updateStoredUser((parsed) => ({
        ...parsed,
        fullName: updated.fullName,
        phone: updated.phone ?? parsed.phone,
        program: updated.program,
        graduationYear: updated.graduationYear,
        alumniVerificationStatus: updated.verificationStatus,
      }));
      setShowResubmitForm(false);
      setResubmitSuccess(
        "Your updated details have been resubmitted and returned to the verification queue."
      );
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "Failed to resubmit registration details.");
      const apiErr = err as Error & { status?: number };
      setResubmitError(
        apiErr.status === 401
          ? "Your verification session is missing or expired. Sign in at the login page with your email and password, then submit your updates."
          : msg
      );
    } finally {
      setIsResubmitting(false);
    }
  };

  const isVerified = verificationStatus === "VERIFIED";

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row bg-[#F8FAFC]">
      {/* ============================================================== */}
      {/* MOBILE TOP BAR: Brand Header (Visible ONLY on Mobile < lg)     */}
      {/* ============================================================== */}
      <div className="lg:hidden bg-[#161D2C] px-5 py-3.5 flex items-center shadow-sm shrink-0">
        <Link to="/" aria-label="IMCC AlmaLink home">
          <img src="/imcc-almalink-logo-white.svg" alt="MES IMCC AlmaLink" className="h-9 w-auto" />
        </Link>
      </div>

      {/* ============================================================== */}
      {/* LEFT COLUMN: Institution Story & Photo (Visible ONLY on lg+)   */}
      {/* ============================================================== */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#161D2C] text-white p-8 lg:p-10 xl:p-14 flex-col justify-between h-full">
        <div className="w-full max-w-[500px] ml-auto flex flex-col justify-between h-full">
          {/* Top: Institution Logo */}
          <div className="pt-2">
            <Link to="/" aria-label="IMCC AlmaLink home" className="inline-block">
              <img
                src="/imcc-almalink-logo-white.svg"
                alt="MES IMCC AlmaLink"
                className="h-12 sm:h-14 lg:h-16 w-auto"
              />
            </Link>
          </div>

          {/* Middle: Brand Promise & Campus Life */}
          <div className="my-auto space-y-4 py-6">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] xl:text-[38px] font-semibold text-white tracking-tight leading-[1.18]">
                A connection that grows beyond graduation.
              </h1>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                Bring your experience back to campus. Inspire students, share expertise and shape
                what comes next.
              </p>
            </div>

            {/* Real Campus Photo from Figma Asset (Proportionally Scaled) */}
            <div className="pt-2">
              <img
                src="/campus-life.png"
                alt="MES IMCC Campus Life"
                className="w-full max-w-[460px] h-[210px] xl:h-[240px] object-cover rounded-xl shadow-xl border border-slate-700/60"
              />
            </div>
          </div>

          {/* Bottom: Institutional Attribution */}
          <div className="text-xs space-y-1">
            <p className="font-semibold text-slate-300">
              MES Institute of Management & Career Courses
            </p>
            <p className="text-slate-500">Pune, Maharashtra · Since 1983</p>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* RIGHT COLUMN: Pending / Verified Notice                        */}
      {/* ============================================================== */}
      <div className="w-full lg:w-1/2 bg-[#F8FAFC] flex flex-col items-center lg:items-start lg:pl-12 xl:pl-16 lg:pr-8 px-4 sm:px-6 py-8 lg:py-10 h-auto lg:h-full overflow-y-auto">
        <div className="w-full max-w-[500px] space-y-4 pb-12">
          {/* Heading & Subtitle */}
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
              {isVerified ? `You're approved, ${firstName}!` : `You're on the list, ${firstName}.`}
            </h2>
            <p className="text-sm text-slate-500 leading-snug">
              {isVerified
                ? "Your registration has been verified against college records. Welcome back to IMCC!"
                : "Your registration was received. We're checking your details against the college records."}
            </p>
          </div>

          {/* Floating Elevated Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04),0_1px_3px_rgb(0,0,0,0.02)] p-6 sm:p-7 space-y-5">
            {/* Account Created Reference Banner */}
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-start gap-3">
              <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0 text-emerald-600 mt-0.5">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-emerald-950">
                  Account created successfully
                </p>
                <p className="text-xs text-emerald-800/90 font-medium mt-0.5 font-mono">
                  {[
                    referenceId ? `Reference ${referenceId}` : null,
                    submissionDate ? `Submitted ${submissionDate}` : "Registration saved",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            {/* REAL-TIME APPROVAL BANNER */}
            {isVerified && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-start gap-3 animate-in fade-in duration-300">
                <Sparkles className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-emerald-950">Registration Verified & Approved!</p>
                  <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                    College administration verified your academic records. You now have full access
                    to the Alumni Portal, events, and cell invitations.
                  </p>
                </div>
              </div>
            )}

            {resubmitSuccess && (
              <div
                role="status"
                className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{resubmitSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setResubmitSuccess(null)}
                  className="font-semibold text-emerald-700 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* REAL-TIME CHANGES REQUESTED BANNER & SELF-SERVICE RESUBMISSION FORM */}
            {verificationStatus === "CHANGES_REQUESTED" && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-amber-950">
                        Action Required: Clarification Needed
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                        {verificationNote ||
                          "Please update your submitted registration details below or contact alumni@imcc.mespune.in."}
                      </p>
                    </div>
                  </div>
                </div>

                {!showResubmitForm ? (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setResubmitError(null);
                        setShowResubmitForm(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors shadow-2xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit & resubmit details</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmit(handleResubmit)}
                    className="p-4 rounded-xl bg-white border border-amber-200/90 space-y-3.5 text-left"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h3 className="text-xs font-bold text-slate-900">
                        Update registration details
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setResubmitError(null);
                          setShowResubmitForm(false);
                        }}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>

                    {resubmitError && (
                      <div
                        role="alert"
                        className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1.5"
                      >
                        <p>{resubmitError}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="resubmit-fullName"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Full name <span className="text-rose-500">*</span>
                        </label>
                        <Input
                          id="resubmit-fullName"
                          type="text"
                          error={!!errors.fullName}
                          {...register("fullName")}
                          className="h-9 rounded-lg text-xs"
                        />
                        {errors.fullName && (
                          <p className="text-[11px] text-rose-600">{errors.fullName.message}</p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="resubmit-phone"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Mobile number <span className="text-rose-500">*</span>
                        </label>
                        <Input
                          id="resubmit-phone"
                          type="tel"
                          maxLength={10}
                          placeholder="9876543210"
                          error={!!errors.phone}
                          {...register("phone")}
                          className="h-9 rounded-lg text-xs"
                        />
                        {errors.phone && (
                          <p className="text-[11px] text-rose-600">{errors.phone.message}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="resubmit-program"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Program <span className="text-rose-500">*</span>
                        </label>
                        <select
                          id="resubmit-program"
                          {...register("program")}
                          className="w-full h-9 rounded-lg bg-white border border-slate-200 text-xs px-2.5 text-slate-700 font-medium focus:outline-none focus:border-brand-iris"
                        >
                          <option value="MCA">MCA</option>
                          <option value="MBA">MBA</option>
                        </select>
                        {errors.program && (
                          <p className="text-[11px] text-rose-600">{errors.program.message}</p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="resubmit-year"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Graduation year <span className="text-rose-500">*</span>
                        </label>
                        <select
                          id="resubmit-year"
                          {...register("graduationYear", { valueAsNumber: true })}
                          className="w-full h-9 rounded-lg bg-white border border-slate-200 text-xs px-2.5 text-slate-700 font-medium focus:outline-none focus:border-brand-iris"
                        >
                          {graduationYears.map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                        {errors.graduationYear && (
                          <p className="text-[11px] text-rose-600">
                            {errors.graduationYear.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="resubmit-enrollment"
                        className="text-xs font-semibold text-slate-700"
                      >
                        College enrollment number <span className="text-rose-500">*</span>
                      </label>
                      <Input
                        id="resubmit-enrollment"
                        type="text"
                        placeholder="e.g. IMCC2021MCA045"
                        error={!!errors.enrollmentNo}
                        {...register("enrollmentNo")}
                        className="h-9 rounded-lg text-xs font-mono"
                      />
                      {errors.enrollmentNo && (
                        <p className="text-[11px] text-rose-600">{errors.enrollmentNo.message}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="resubmit-note"
                        className="text-xs font-semibold text-slate-700"
                      >
                        Clarification note for reviewer
                      </label>
                      <textarea
                        id="resubmit-note"
                        rows={2}
                        placeholder="Optional message explaining the updated details..."
                        {...register("note")}
                        className="w-full p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 resize-none focus:outline-none focus:border-brand-iris"
                      />
                      {errors.note && (
                        <p className="text-[11px] text-rose-600">{errors.note.message}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Button
                        type="submit"
                        disabled={isResubmitting}
                        className="h-9 px-4 rounded-lg bg-brand-iris hover:bg-brand-iris/90 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{isResubmitting ? "Resubmitting..." : "Submit updated details"}</span>
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* REAL-TIME REJECTED BANNER */}
            {verificationStatus === "REJECTED" && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-rose-950">Registration Not Approved</p>
                  <p className="text-xs text-rose-800 mt-0.5 leading-relaxed">
                    {verificationNote ||
                      "Your details could not be matched with college records. Contact alumni@imcc.mespune.in."}
                  </p>
                </div>
              </div>
            )}

            {/* "What happens next?" Stepper Card */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">What happens next?</h3>
                  <button
                    onClick={checkStatus}
                    title="Check status now"
                    className="p-1 rounded text-slate-400 hover:text-brand-iris transition-colors"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isChecking ? "animate-spin text-brand-iris" : ""}`}
                    />
                  </button>
                </div>

                {isVerified ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    Verified by college
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                    Pending verification
                  </span>
                )}
              </div>

              {/* Steps Progress List */}
              <div className="border border-slate-100 rounded-xl divide-y divide-slate-100 overflow-hidden bg-slate-50/40 text-xs">
                {/* Step 1: Registration received */}
                <div className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-5 w-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold">
                      ✓
                    </div>
                    <span className="font-medium text-slate-700">Registration received</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <span className="text-[10px]">●</span> Completed
                  </span>
                </div>

                {/* Step 2: College verification */}
                <div
                  className={`p-3 flex items-center justify-between ${isVerified ? "bg-emerald-50/30" : "bg-amber-50/30"}`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-5 w-5 rounded-full ${isVerified ? "bg-emerald-500" : "bg-amber-500"} text-white flex items-center justify-center text-[10px] font-bold`}
                    >
                      {isVerified ? "✓" : "2"}
                    </div>
                    <span className="font-medium text-slate-800">College verification</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 ${isVerified ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}`}
                  >
                    <span className="text-[10px]">●</span> {isVerified ? "Completed" : "Pending"}
                  </span>
                </div>

                {/* Step 3: Alumni portal access */}
                <div
                  className={`p-3 flex items-center justify-between ${isVerified ? "bg-emerald-50/20" : "opacity-70"}`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-5 w-5 rounded-full ${isVerified ? "bg-emerald-500 text-white" : "bg-slate-300 text-slate-600"} flex items-center justify-center text-[10px] font-bold`}
                    >
                      {isVerified ? "✓" : "3"}
                    </div>
                    <span
                      className={`font-medium ${isVerified ? "text-slate-800 font-semibold" : "text-slate-500"}`}
                    >
                      Alumni portal access
                    </span>
                  </div>
                  <span
                    className={
                      isVerified ? "text-emerald-700 font-bold" : "text-slate-400 font-medium"
                    }
                  >
                    {isVerified ? "Active" : "After approval"}
                  </span>
                </div>
              </div>
            </div>

            {/* Informational Box */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 leading-relaxed">
              {isVerified ? (
                <span>
                  Your profile is fully verified. Click the button below to sign in and open your
                  alumni portal.
                </span>
              ) : (
                <span>
                  Verification usually takes <strong>2–3 working days</strong>. We'll email{" "}
                  <span className="font-semibold text-slate-800">
                    {email || "your registered email"}
                  </span>{" "}
                  when your account is verified or if we need changes.
                </span>
              )}
            </div>

            {/* Action Button: Dynamic based on approval */}
            {isVerified ? (
              <Link to="/login" className="block w-full">
                <Button className="w-full h-11 rounded-xl bg-brand-iris hover:bg-brand-iris/90 text-white font-medium text-sm transition-all flex items-center justify-center gap-2 shadow-sm">
                  <span>Sign in to Alumni Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Link to="/login" className="block w-full">
                <Button
                  variant="outline"
                  className="w-full h-11 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium text-sm transition-all flex items-center justify-center gap-2 shadow-xs"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to sign in</span>
                </Button>
              </Link>
            )}

            {/* Restriction Helper */}
            {!isVerified && (
              <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                While verification is pending, activity invitations and contribution records are
                unavailable.
              </p>
            )}
          </div>

          {/* Institutional Help & Trust Anchor */}
          <div className="text-center space-y-0.5 text-xs text-slate-400">
            <p>
              Need help?{" "}
              <a
                href="mailto:alumni@imcc.mespune.in"
                className="text-slate-600 hover:text-brand-iris underline transition-colors"
              >
                alumni@imcc.mespune.in
              </a>
            </p>
            <p className="text-[11px] text-slate-400">
              Your information is used only for college alumni engagement.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
export default RegistrationPendingPage;
