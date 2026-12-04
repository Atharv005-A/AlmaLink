import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LogOut, X } from "lucide-react";

interface ConfirmLogoutModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export const ConfirmLogoutModal: React.FC<ConfirmLogoutModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoggingOut) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isLoggingOut, onCancel]);

  if (!open || typeof document === "undefined") return null;

  const handleConfirmClick = async () => {
    setIsLoggingOut(true);
    try {
      await onConfirm();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isLoggingOut) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-logout-title"
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
              <LogOut className="h-4 w-4" />
            </div>
            <div>
              <h3 id="confirm-logout-title" className="text-base font-bold text-slate-900">
                Sign out of AlmaLink?
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Confirm before ending your active session.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onCancel}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Do you want to log out? You will need to sign in again to access your workspace.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={handleConfirmClick}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{isLoggingOut ? "Signing out..." : "Yes, sign out"}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ConfirmLogoutModal;
