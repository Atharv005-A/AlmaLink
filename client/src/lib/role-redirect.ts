import { Role } from "@almalink/shared";

export interface RoleDestination {
  path: string;
  label: string;
  state?: {
    fullName?: string;
    email?: string;
  };
}

export function getRoleDestination(
  user: { role?: Role | string; fullName?: string; email?: string } | null | undefined,
  alumniVerificationStatus?: string | null
): RoleDestination {
  if (!user?.role) {
    return { path: "/login", label: "Sign in" };
  }

  if (user.role === Role.SUPER_ADMIN || user.role === Role.COLLEGE_ADMIN) {
    return { path: "/admin/dashboard", label: "Open Admin Dashboard" };
  }

  if (user.role === Role.CELL_COORDINATOR) {
    return { path: "/coordinator/dashboard", label: "Open Cell Workspace" };
  }

  if (user.role === Role.ALUMNI) {
    if (alumniVerificationStatus !== "VERIFIED") {
      return {
        path: "/alumni/pending",
        label: "Check Verification Status",
        state: { fullName: user.fullName, email: user.email },
      };
    }
    return { path: "/alumni/home", label: "Open Alumni Portal" };
  }

  return { path: "/", label: "Return Home" };
}
