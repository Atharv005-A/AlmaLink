import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Role } from "@almalink/shared";
import { clearAuthSession, getAuthToken, getStoredUser } from "@/lib/auth-storage";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Role[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const location = useLocation();

  const token = getAuthToken();
  const user = getStoredUser<{
    role?: Role;
    fullName?: string;
    email?: string;
    alumniVerificationStatus?: string | null;
  }>();

  // 1. If no active session or token, clear stale user metadata and redirect to login
  if (!token || !user) {
    if (!token) {
      clearAuthSession();
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Restrict unverified alumni strictly to the pending notice screen
  if (
    user.role === Role.ALUMNI &&
    user.alumniVerificationStatus &&
    user.alumniVerificationStatus !== "VERIFIED"
  ) {
    return <Navigate to="/alumni/pending" replace />;
  }

  // 2. If route has role restrictions and current user role is not permitted
  if (allowedRoles && allowedRoles.length > 0 && user.role) {
    if (!allowedRoles.includes(user.role)) {
      // Redirect user safely to their role's home workspace
      if (user.role === Role.SUPER_ADMIN || user.role === Role.COLLEGE_ADMIN) {
        return <Navigate to="/admin/dashboard" replace />;
      }
      if (user.role === Role.CELL_COORDINATOR) {
        return <Navigate to="/coordinator/dashboard" replace />;
      }
      if (user.role === Role.ALUMNI) {
        return <Navigate to="/alumni/home" replace />;
      }
      return <Navigate to="/login" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
