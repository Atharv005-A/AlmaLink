import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  CheckCircle2,
  Mail,
  Loader2,
  UserCog,
  AlertCircle,
  X,
  Trash2,
} from "lucide-react";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import {
  useCells,
  useStaffList,
  useToggleCell,
  useAssignCoordinator,
  useUpdateStaffStatus,
  useResendInvite,
  useDeleteInvitedStaff,
  CellItem,
  StaffItem,
} from "@/api/staff-cells.api";

export const StaffAndCellsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "cells" ? "cells" : "staff";

  // Filter states for Staff tab
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [cellFilter, setCellFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Selected staff / modal states
  const [deactivatingStaff, setDeactivatingStaff] = useState<StaffItem | null>(null);
  const [deletingInvitedStaff, setDeletingInvitedStaff] = useState<StaffItem | null>(null);
  const [deactivatedSuccess, setDeactivatedSuccess] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [assignmentSuccess, setAssignmentSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [permissionsModalStaff, setPermissionsModalStaff] = useState<StaffItem | null>(null);

  // Coordinator assignment / handover modal state
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignCellId, setAssignCellId] = useState<number>(0);
  const [assignUserId, setAssignUserId] = useState<number>(0);
  const [assignModalError, setAssignModalError] = useState<string | null>(null);

  // Queries & Mutations
  const { data: cellsData, isLoading: cellsLoading, refetch: refetchCells } = useCells();
  const {
    data: staffData,
    isLoading: staffLoading,
    refetch: refetchStaff,
  } = useStaffList({
    search: search || undefined,
    role: roleFilter !== "ALL" ? roleFilter : undefined,
    cell: cellFilter !== "ALL" ? cellFilter : undefined,
    status: statusFilter !== "ALL" ? statusFilter : undefined,
  });
  const { data: allCoordinators = [] } = useStaffList({ role: "COORDINATOR" });

  const updateStaffStatusMutation = useUpdateStaffStatus();
  const resendInviteMutation = useResendInvite();
  const deleteInvitedStaffMutation = useDeleteInvitedStaff();
  const toggleCellMutation = useToggleCell();
  const assignCoordinatorMutation = useAssignCoordinator();

  // Handle Tab Switch
  const handleTabChange = (tab: "staff" | "cells") => {
    setSearchParams({ tab });
  };

  // Live Counts
  const totalStaffCount = staffData?.length ?? 0;
  const totalCellsCount = cellsData?.length ?? 0;
  const activeCellsCount = cellsData?.filter((c) => c.isActive).length ?? 0;
  const unassignedCells = cellsData?.filter((c) => c.coordinators.length === 0) ?? [];
  const eligibleCoordinators = allCoordinators.filter(
    (s) => s.status !== "INACTIVE" && s.status !== "ARCHIVED"
  );

  const openAssignModal = (options?: { cellId?: number; userId?: number }) => {
    const defaultCellId = options?.cellId || cellsData?.[0]?.cellId || 0;
    const defaultUserId = options?.userId || eligibleCoordinators[0]?.userId || 0;
    setAssignCellId(defaultCellId);
    setAssignUserId(defaultUserId);
    setAssignModalError(null);
    setIsAssignModalOpen(true);
  };

  const handleAssignCoordinator = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignModalError(null);
    if (!assignCellId || !assignUserId) {
      setAssignModalError("Please select both a target cell and an active coordinator.");
      return;
    }

    try {
      await assignCoordinatorMutation.mutateAsync({
        cellId: assignCellId,
        userId: assignUserId,
      });
      const cellName = cellsData?.find((c) => c.cellId === assignCellId)?.name || "selected cell";
      const staffName =
        eligibleCoordinators.find((s) => s.userId === assignUserId)?.fullName || "Coordinator";
      setAssignmentSuccess(`${staffName} assigned to ${cellName}.`);
      setIsAssignModalOpen(false);
    } catch (err: unknown) {
      setAssignModalError(
        err instanceof Error ? err.message : "Failed to assign coordinator to cell."
      );
    }
  };

  // Handle Deactivation
  const handleConfirmDeactivate = async () => {
    if (!deactivatingStaff) return;
    setActionError(null);
    try {
      await updateStaffStatusMutation.mutateAsync({
        userId: deactivatingStaff.userId,
        status: "INACTIVE",
      });
      setDeactivatedSuccess(deactivatingStaff.fullName);
      setDeactivatingStaff(null);
      refetchStaff();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to deactivate staff account.");
    }
  };

  // Handle Reactivation
  const handleReactivate = async (staff: StaffItem) => {
    setActionError(null);
    try {
      await updateStaffStatusMutation.mutateAsync({
        userId: staff.userId,
        status: "ACTIVE",
      });
      refetchStaff();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to reactivate staff account.");
    }
  };

  // Handle Resend Invite
  const handleResendInvite = async (staff: StaffItem) => {
    setActionError(null);
    try {
      await resendInviteMutation.mutateAsync(staff.userId);
      setResendSuccess(staff.email);
      setTimeout(() => setResendSuccess(null), 4000);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to resend invitation email.");
    }
  };

  // Handle Toggle Cell Status
  const handleToggleCell = async (cellId: number) => {
    setActionError(null);
    try {
      await toggleCellMutation.mutateAsync(cellId);
      refetchCells();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to update cell status.");
    }
  };

  // Handle Delete Pending Staff Invitation
  const handleConfirmDeleteInvite = async () => {
    if (!deletingInvitedStaff) return;
    setActionError(null);
    try {
      await deleteInvitedStaffMutation.mutateAsync(deletingInvitedStaff.userId);
      setDeleteSuccess(`${deletingInvitedStaff.fullName} (${deletingInvitedStaff.email})`);
      setDeletingInvitedStaff(null);
      refetchStaff();
      refetchCells();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete pending staff invitation."
      );
      setDeletingInvitedStaff(null);
    }
  };

  const renderCellStatusButton = (cell: CellItem) => (
    <button
      type="button"
      onClick={() => handleToggleCell(cell.cellId)}
      title="Click to toggle status"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
        cell.isActive
          ? "text-blue-700 bg-blue-50 border border-blue-200"
          : "text-slate-500 bg-slate-100 border border-slate-200"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${cell.isActive ? "bg-blue-600" : "bg-slate-400"}`}
      />
      <span>{cell.isActive ? "Active" : "Inactive"}</span>
    </button>
  );

  const renderStaffStatusBadge = (staff: StaffItem) => {
    const isInvited = staff.status === "INVITED";
    const isInactive = staff.status === "INACTIVE" || staff.status === "ARCHIVED";
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
          isInvited
            ? "text-indigo-700 bg-indigo-50 border border-indigo-200"
            : isInactive
              ? "text-slate-500 bg-slate-100 border border-slate-200"
              : "text-blue-700 bg-blue-50 border border-blue-200"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isInvited ? "bg-indigo-500" : isInactive ? "bg-slate-400" : "bg-blue-600"
          }`}
        />
        <span>{isInvited ? "Invited" : isInactive ? "Inactive" : "Active"}</span>
      </span>
    );
  };

  const renderStaffActions = (staff: StaffItem) => {
    const isCollegeAdmin = staff.role.includes("Admin");
    const isInvited = staff.status === "INVITED";
    const isInactive = staff.status === "INACTIVE" || staff.status === "ARCHIVED";

    if (isInvited) {
      return (
        <div className="inline-flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleResendInvite(staff)}
            disabled={resendInviteMutation.isPending}
            className="text-xs font-semibold text-[#5D5FEF] hover:text-[#4B4DDB] transition-colors disabled:opacity-50"
          >
            Resend invite
          </button>
          <button
            type="button"
            onClick={() => setDeletingInvitedStaff(staff)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        </div>
      );
    }

    if (isCollegeAdmin) {
      return (
        <button
          type="button"
          onClick={() => setPermissionsModalStaff(staff)}
          className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          View permissions
        </button>
      );
    }

    if (isInactive) {
      return (
        <button
          type="button"
          onClick={() => handleReactivate(staff)}
          className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 transition-colors"
        >
          Reactivate
        </button>
      );
    }

    return (
      <div className="inline-flex items-center gap-3">
        <button
          type="button"
          onClick={() =>
            openAssignModal({
              cellId: staff.assignedCellId ?? undefined,
              userId: staff.userId,
            })
          }
          className="text-xs font-semibold text-[#5D5FEF] hover:text-[#4B4DDB] transition-colors"
        >
          Transfer cell
        </button>
        <button
          type="button"
          onClick={() => setDeactivatingStaff(staff)}
          className="text-xs font-semibold text-slate-600 hover:text-rose-600 transition-colors"
        >
          Deactivate
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* 1. Desktop Persistent Left Sidebar */}
      <AdminSidebar activeNav="staff" />

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[
            { label: "Staff & cells", href: "/admin/staff" },
            { label: activeTab === "cells" ? "Cells" : "Staff" },
          ]}
        />

        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Top Title & Header Section */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {activeTab === "cells"
                  ? "Give every cell a clear owner"
                  : "The people behind the connection"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                {activeTab === "cells"
                  ? "Engagement cells organize alumni expertise across college initiatives."
                  : "Manage college staff accounts, permissions and cell assignments."}
              </p>
            </div>

            {/* Top Action CTA */}
            <div>
              {activeTab === "cells" ? (
                <button
                  onClick={() => navigate("/admin/cells/create")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#5D5FEF] text-white text-sm font-semibold hover:bg-[#4B4DDB] transition-all shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create cell</span>
                </button>
              ) : (
                <button
                  onClick={() => navigate("/admin/staff/invite")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#5D5FEF] text-white text-sm font-semibold hover:bg-[#4B4DDB] transition-all shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add staff</span>
                </button>
              )}
            </div>
          </div>

          {/* Success Banners */}
          {deactivatedSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Staff account deactivated:</strong> {deactivatedSuccess} can no longer
                  sign in. Their historical records are preserved.
                </span>
              </div>
              <button
                onClick={() => setDeactivatedSuccess(null)}
                className="text-xs text-emerald-600 hover:text-emerald-900 font-semibold"
              >
                Dismiss
              </button>
            </div>
          )}

          {resendSuccess && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs sm:text-sm flex items-center gap-2 animate-in fade-in">
              <Mail className="h-4 w-4 text-blue-600 shrink-0" />
              <span>Invitation email successfully resent to {resendSuccess}</span>
            </div>
          )}

          {assignmentSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{assignmentSuccess}</span>
              </div>
              <button
                onClick={() => setAssignmentSuccess(null)}
                className="text-xs text-emerald-600 hover:text-emerald-900 font-semibold"
              >
                Dismiss
              </button>
            </div>
          )}

          {deleteSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Pending invitation deleted:</strong> {deleteSuccess} was removed before
                  activation.
                </span>
              </div>
              <button
                onClick={() => setDeleteSuccess(null)}
                className="text-xs text-emerald-600 hover:text-emerald-900 font-semibold"
              >
                Dismiss
              </button>
            </div>
          )}

          {actionError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>{actionError}</span>
              </div>
              <button
                onClick={() => setActionError(null)}
                className="text-xs text-rose-600 hover:text-rose-900 font-semibold"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Tab Switcher (Figma: Staff · 8 | Cells · 5) */}
          <div className="flex items-center gap-6 border-b border-slate-200 pt-1">
            <button
              onClick={() => handleTabChange("staff")}
              className={`pb-3 text-sm font-medium transition-colors relative flex items-center gap-1.5 ${
                activeTab === "staff"
                  ? "text-[#5D5FEF] font-bold"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <span>Staff · {totalStaffCount}</span>
              {activeTab === "staff" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#5D5FEF] rounded-full" />
              )}
            </button>

            <button
              onClick={() => handleTabChange("cells")}
              className={`pb-3 text-sm font-medium transition-colors relative flex items-center gap-1.5 ${
                activeTab === "cells"
                  ? "text-[#5D5FEF] font-bold"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <span>Cells · {totalCellsCount}</span>
              {activeTab === "cells" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#5D5FEF] rounded-full" />
              )}
            </button>
          </div>

          {/* ======================================================== */}
          {/* TAB 1: CELLS OVERVIEW (Figma Frame 3314:46982) */}
          {/* ======================================================== */}
          {activeTab === "cells" && (
            <div className="space-y-6">
              {/* College engagement cells table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">College engagement cells</h2>
                </div>

                {cellsLoading ? (
                  <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin text-[#5D5FEF]" />
                    <span>Loading college cells...</span>
                  </div>
                ) : !cellsData || cellsData.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    No college engagement cells configured yet.
                  </div>
                ) : (
                  <>
                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {cellsData.map((cell) => {
                        const coordinatorNames = cell.coordinators.map((c) => c.fullName);
                        return (
                          <div key={cell.cellId} className="p-4 space-y-3 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-semibold text-sm text-slate-900">
                                  {cell.name.replace(" Cell", "")}
                                </p>
                                <p className="text-slate-500 mt-0.5">{cell.focus}</p>
                              </div>
                              {renderCellStatusButton(cell)}
                            </div>

                            <div className="rounded-xl bg-slate-50 p-2.5 space-y-1.5">
                              <div>
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                  Coordinators
                                </span>
                                {coordinatorNames.length > 0 ? (
                                  <span className="font-medium text-slate-700">
                                    {coordinatorNames.join(", ")}
                                  </span>
                                ) : (
                                  <span className="text-amber-600 italic">Awaiting assignment</span>
                                )}
                              </div>
                              <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-200/70">
                                <span>Upcoming: {cell.upcomingCount}</span>
                                <span>Approved records: {cell.approvedRecordsCount}</span>
                              </div>
                            </div>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() =>
                                  openAssignModal({
                                    cellId: cell.cellId,
                                    userId: cell.coordinators[0]?.userId,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#5D5FEF]/10 text-xs font-semibold text-[#5D5FEF] hover:bg-[#5D5FEF]/20 transition-colors"
                              >
                                <UserCog className="h-3.5 w-3.5" />
                                <span>{coordinatorNames.length > 0 ? "Reassign" : "Assign"}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div
                      className="hidden md:block overflow-x-auto"
                      tabIndex={0}
                      role="region"
                      aria-label="College engagement cells table"
                    >
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-100">
                          <tr>
                            <th scope="col" className="px-6 py-3.5">
                              Cell
                            </th>
                            <th scope="col" className="px-6 py-3.5">
                              Coordinators
                            </th>
                            <th scope="col" className="px-6 py-3.5">
                              Focus
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-center">
                              Upcoming
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-center">
                              Approved records
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-center">
                              Status
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-right">
                              Assignment
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {cellsData.map((cell) => {
                            const coordinatorNames = cell.coordinators.map((c) => c.fullName);
                            return (
                              <tr
                                key={cell.cellId}
                                className="hover:bg-slate-50/60 transition-colors"
                              >
                                <td className="px-6 py-4 font-semibold text-slate-900">
                                  {cell.name.replace(" Cell", "")}
                                </td>
                                <td className="px-6 py-4 text-slate-600">
                                  {coordinatorNames.length > 0 ? (
                                    <span>{coordinatorNames.join(", ")}</span>
                                  ) : (
                                    <span className="text-amber-600 italic font-normal">
                                      Awaiting assignment
                                    </span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-slate-500">{cell.focus}</td>
                                <td className="px-6 py-4 text-center font-medium text-slate-900">
                                  {cell.upcomingCount}
                                </td>
                                <td className="px-6 py-4 text-center font-medium text-slate-900">
                                  {cell.approvedRecordsCount}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  {renderCellStatusButton(cell)}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openAssignModal({
                                        cellId: cell.cellId,
                                        userId: cell.coordinators[0]?.userId,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#5D5FEF] hover:text-[#4B4DDB] transition-colors"
                                  >
                                    <UserCog className="h-3.5 w-3.5" />
                                    <span>
                                      {coordinatorNames.length > 0 ? "Reassign" : "Assign"}
                                    </span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                <div className="p-4 bg-slate-50/50 border-t border-slate-100 text-[11px] text-slate-500">
                  {activeCellsCount} of {totalCellsCount} engagement cells active ·{" "}
                  {unassignedCells.length === 0
                    ? "All cells have assigned coordinators."
                    : `${unassignedCells.length} cell${unassignedCells.length === 1 ? "" : "s"} awaiting coordinator assignment.`}
                </div>
              </div>

              {/* Bottom Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left Card: Coordinator assignments */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-slate-900">Coordinator assignments</h3>
                    {unassignedCells.length > 0 ? (
                      <>
                        <p className="text-xs font-semibold text-amber-700">
                          {unassignedCells.length} cell
                          {unassignedCells.length === 1 ? "" : "s"} without a coordinator
                        </p>
                        <p className="text-xs text-slate-500">
                          {unassignedCells.map((c) => c.name).join(", ")}
                        </p>
                      </>
                    ) : cellsData && cellsData.length > 0 ? (
                      <>
                        <p className="text-xs font-semibold text-slate-600">{cellsData[0].name}</p>
                        <p className="text-xs text-slate-500">
                          {cellsData[0].coordinators[0]
                            ? `${cellsData[0].coordinators[0].fullName} · ${cellsData[0].coordinators[0].email}`
                            : "No coordinator assigned yet."}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">No college cells configured yet.</p>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => openAssignModal({ cellId: unassignedCells[0]?.cellId })}
                      disabled={totalCellsCount === 0 || eligibleCoordinators.length === 0}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
                    >
                      Transfer / Assign coordinator
                    </button>
                  </div>

                  {/* Purple Notice Box */}
                  <div className="p-4 rounded-xl bg-[#5D5FEF]/10 border border-[#5D5FEF]/20 space-y-1">
                    <h4 className="text-xs font-bold text-[#5D5FEF]">Cell-scoped permissions</h4>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Reassignment changes future access. Historical actions retain their original
                      author and cell.
                    </p>
                  </div>
                </div>

                {/* Right Card: Create with purpose */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h3 className="text-base font-bold text-slate-900">Create with purpose</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Assign at least one active or invited coordinator to every cell. An unassigned
                      cell cannot publish activities.
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Cell names must be unique. Deactivation preserves activity and participation
                      history.
                    </p>
                  </div>

                  <div>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                      Admin-managed
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: STAFF DIRECTORY (Figma Frame 3314:46836) */}
          {/* ======================================================== */}
          {activeTab === "staff" && (
            <div className="space-y-6">
              {/* Filter Controls Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Search input */}
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search staff"
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/20 focus:border-[#5D5FEF] transition-all"
                  />
                </div>

                {/* Role Filter */}
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/20 focus:border-[#5D5FEF] text-slate-700"
                >
                  <option value="ALL">Role · All</option>
                  <option value="ADMIN">Role · Admin</option>
                  <option value="COORDINATOR">Role · Coordinator</option>
                </select>

                {/* Cell Filter */}
                <select
                  value={cellFilter}
                  onChange={(e) => setCellFilter(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/20 focus:border-[#5D5FEF] text-slate-700"
                >
                  <option value="ALL">Cell · All</option>
                  {cellsData?.map((cell) => (
                    <option key={cell.cellId} value={String(cell.cellId)}>
                      Cell · {cell.name.replace(" Cell", "")}
                    </option>
                  ))}
                  <option value="UNASSIGNED">Cell · Unassigned</option>
                </select>

                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/20 focus:border-[#5D5FEF] text-slate-700"
                >
                  <option value="ALL">Status · All</option>
                  <option value="ACTIVE">Status · Active</option>
                  <option value="INVITED">Status · Invited</option>
                  <option value="INACTIVE">Status · Inactive</option>
                </select>
              </div>

              {/* Staff Table Card */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">College staff</h2>
                </div>

                {staffLoading ? (
                  <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin text-[#5D5FEF]" />
                    <span>Loading staff directory...</span>
                  </div>
                ) : !staffData || staffData.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    No staff accounts match the active filters.
                  </div>
                ) : (
                  <>
                    {/* Mobile Card List */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {staffData.map((staff) => (
                        <div key={staff.userId} className="p-4 space-y-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-slate-900 truncate">
                                {staff.fullName}
                              </p>
                              <p className="text-slate-500 truncate">{staff.email}</p>
                            </div>
                            {renderStaffStatusBadge(staff)}
                          </div>

                          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5">
                            <div>
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                Role
                              </span>
                              <span className="font-medium text-slate-700">{staff.role}</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                Assigned cell
                              </span>
                              <span className="font-medium text-slate-700">
                                {staff.assignedCellName?.replace(" Cell", "") || "Unassigned"}
                              </span>
                            </div>
                          </div>

                          <div className="flex justify-end pt-1">{renderStaffActions(staff)}</div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div
                      className="hidden md:block overflow-x-auto"
                      tabIndex={0}
                      role="region"
                      aria-label="College staff directory table"
                    >
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-100">
                          <tr>
                            <th scope="col" className="px-6 py-3.5">
                              Staff member
                            </th>
                            <th scope="col" className="px-6 py-3.5">
                              Email
                            </th>
                            <th scope="col" className="px-6 py-3.5">
                              Role
                            </th>
                            <th scope="col" className="px-6 py-3.5">
                              Assigned cell
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-center">
                              Status
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-right">
                              Action
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {staffData.map((staff) => (
                            <tr
                              key={staff.userId}
                              className="hover:bg-slate-50/60 transition-colors"
                            >
                              <td className="px-6 py-4 font-semibold text-slate-900">
                                {staff.fullName}
                              </td>
                              <td className="px-6 py-4 text-slate-600 truncate max-w-[200px]">
                                {staff.email}
                              </td>
                              <td className="px-6 py-4 text-slate-700">{staff.role}</td>
                              <td className="px-6 py-4 text-slate-700">
                                {staff.assignedCellName?.replace(" Cell", "")}
                              </td>
                              <td className="px-6 py-4 text-center">
                                {renderStaffStatusBadge(staff)}
                              </td>
                              <td className="px-6 py-4 text-right">{renderStaffActions(staff)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Showing {staffData?.length ? 1 : 0}–{staffData?.length || 0} of{" "}
                    {totalStaffCount} staff accounts
                  </span>
                </div>
              </div>

              {/* Bottom Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Deactivate confirmation widget */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900">
                      Deactivate staff · confirmation
                    </h3>
                    <p className="text-xs font-semibold text-slate-700">
                      {deactivatingStaff
                        ? deactivatingStaff.fullName
                        : "Select a coordinator row above"}
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {deactivatingStaff
                        ? "Deactivate this account? Sign-in access will be removed immediately. Historical activities and audit records remain intact."
                        : "Click Deactivate on any active coordinator account above to revoke sign-in access while preserving historical audit trails."}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      onClick={() => setDeactivatingStaff(null)}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmDeactivate}
                      disabled={!deactivatingStaff || updateStaffStatusMutation.isPending}
                      className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors disabled:opacity-50"
                    >
                      {updateStaffStatusMutation.isPending
                        ? "Deactivating..."
                        : "Deactivate account"}
                    </button>
                  </div>
                </div>

                {/* Account Policy widget */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h3 className="text-base font-bold text-slate-900">Account policy</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Staff accounts are admin-created. Invitations go to institutional email
                      addresses; the teacher chooses a password through the secure invitation page.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#5D5FEF]/10 border border-[#5D5FEF]/20 space-y-1">
                    <h4 className="text-xs font-bold text-[#5D5FEF]">Least-privilege access</h4>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Coordinators can access only their assigned cell. Admins manage college-wide
                      verification, cell governance and reporting.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Assign / Transfer Coordinator Modal */}
          {isAssignModalOpen && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
              onClick={() => setIsAssignModalOpen(false)}
            >
              <div
                className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Assign / Transfer Coordinator
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Each coordinator manages one primary cell at a time.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAssignModalOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {assignModalError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{assignModalError}</span>
                  </div>
                )}

                <form onSubmit={handleAssignCoordinator} className="space-y-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="assign-cell-select"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Target Engagement Cell
                    </label>
                    <select
                      id="assign-cell-select"
                      value={assignCellId}
                      onChange={(e) => setAssignCellId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/20 focus:border-[#5D5FEF] text-slate-800"
                    >
                      {cellsData?.map((cell) => (
                        <option key={cell.cellId} value={cell.cellId}>
                          {cell.name} ({cell.coordinators.length} assigned)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="assign-coordinator-select"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Faculty Coordinator
                    </label>
                    <select
                      id="assign-coordinator-select"
                      value={assignUserId}
                      onChange={(e) => setAssignUserId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/20 focus:border-[#5D5FEF] text-slate-800"
                    >
                      {eligibleCoordinators.length === 0 ? (
                        <option value={0}>No eligible coordinators available</option>
                      ) : (
                        eligibleCoordinators.map((coord) => (
                          <option key={coord.userId} value={coord.userId}>
                            {coord.fullName} — {coord.assignedCellName || "Unassigned"}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsAssignModalOpen(false)}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        assignCoordinatorMutation.isPending || eligibleCoordinators.length === 0
                      }
                      className="px-4 py-2 rounded-lg bg-[#5D5FEF] text-white text-xs font-semibold hover:bg-[#4B4DDB] transition-colors disabled:opacity-50"
                    >
                      {assignCoordinatorMutation.isPending ? "Saving..." : "Confirm assignment"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete Pending Invitation Confirmation Modal */}
          {deletingInvitedStaff && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
              onClick={() => setDeletingInvitedStaff(null)}
            >
              <div
                className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-rose-600">
                    <Trash2 className="h-4 w-4" />
                    <h3 className="text-base font-bold text-slate-900">
                      Delete pending invitation
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeletingInvitedStaff(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                  <p>
                    Remove the unaccepted invitation for{" "}
                    <strong className="text-slate-900">{deletingInvitedStaff.fullName}</strong> (
                    <span className="font-mono text-slate-700">{deletingInvitedStaff.email}</span>
                    )?
                  </p>
                  <p className="text-slate-500">
                    Their pending cell assignment ({deletingInvitedStaff.assignedCellName}) and
                    unactivated account record will be deleted permanently. Their onboarding link
                    will stop working.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDeletingInvitedStaff(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteInvite}
                    disabled={deleteInvitedStaffMutation.isPending}
                    className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors disabled:opacity-50"
                  >
                    {deleteInvitedStaffMutation.isPending ? "Deleting..." : "Delete invitation"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Permissions Modal */}
          {permissionsModalStaff && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900">Admin Permissions</h3>
                  <button
                    onClick={() => setPermissionsModalStaff(null)}
                    className="text-slate-400 hover:text-slate-600 text-sm font-semibold"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-2 text-xs text-slate-600">
                  <p>
                    <strong>Member:</strong> {permissionsModalStaff.fullName}
                  </p>
                  <p>
                    <strong>Role:</strong> {permissionsModalStaff.role}
                  </p>
                  <p>
                    <strong>Cell Scope:</strong> {permissionsModalStaff.assignedCellName}
                  </p>
                  <div className="pt-2 border-t border-slate-100">
                    <p className="font-semibold text-slate-800">Granted Privileges:</p>
                    <ul className="list-disc pl-5 mt-1 space-y-1">
                      <li>Full College Administration & Verification Queue Review</li>
                      <li>Creation and deactivation of college engagement cells</li>
                      <li>Staff invitation and coordinator role assignments</li>
                      <li>College-wide audit log access and engagement reports</li>
                    </ul>
                  </div>
                </div>
                <div className="pt-2 text-right">
                  <button
                    onClick={() => setPermissionsModalStaff(null)}
                    className="px-4 py-2 bg-[#5D5FEF] text-white text-xs font-semibold rounded-lg hover:bg-[#4B4DDB]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 px-6 sm:px-8 py-4 bg-white text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 mt-auto">
          <span>IMCC AlmaLink · MES, Pune</span>
          <span>Academic year · 1 Jul 2026 – 30 Jun 2027</span>
        </footer>
      </div>
    </div>
  );
};

export default StaffAndCellsPage;
