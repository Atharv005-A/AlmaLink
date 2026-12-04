import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "@/api/auth.api";
import { NotificationBell } from "@/components/common/NotificationBell";
import { HeaderUserMenu } from "@/components/common/HeaderUserMenu";
import { LayoutDashboard, Bell } from "lucide-react";

interface AdminHeaderProps {
  breadcrumbs?: { label: string; href?: string }[];
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  breadcrumbs = [{ label: "Workspace", href: "/admin/dashboard" }, { label: "Dashboard" }],
}) => {
  const navigate = useNavigate();

  let user: { fullName?: string; email?: string; role?: string } | null = null;
  try {
    const raw = localStorage.getItem("almalink_user");
    if (raw) user = JSON.parse(raw);
  } catch {}

  const isCoordinator = user
    ? user.role === "CELL_COORDINATOR"
    : window.location.pathname.startsWith("/coordinator");

  if (!user) {
    if (isCoordinator) {
      user = {
        fullName: "Prof. Meera Kulkarni",
        email: "meera.tech@imcc.mespune.in",
        role: "CELL_COORDINATOR",
      };
    } else {
      user = {
        fullName: "Dr. Anjali Joshi",
        email: "admin@imcc.mespune.in",
        role: "COLLEGE_ADMIN",
      };
    }
  }

  const getInitials = (name?: string) => {
    if (!name) return "AJ";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    const cleanParts = parts.filter(
      (p) =>
        !["dr.", "dr", "prof.", "prof", "mr.", "mr", "ms.", "ms", "mrs.", "mrs"].includes(
          p.toLowerCase()
        )
    );
    if (cleanParts.length >= 2) {
      return (cleanParts[0][0] + cleanParts[cleanParts.length - 1][0]).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getRoleLabel = (role?: string) => {
    if (role === "SUPER_ADMIN") return "Super Administrator";
    if (role === "COLLEGE_ADMIN") return "HOD · Administrator";
    if (role === "CELL_COORDINATOR") return "Cell Coordinator";
    if (role === "ALUMNI") return "Alumni Member";
    return "HOD · Administrator";
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {}
    navigate("/login");
  };

  const dashboardHref = isCoordinator ? "/coordinator/dashboard" : "/admin/dashboard";
  const notificationsHref = isCoordinator ? "/coordinator/notifications" : "/admin/notifications";

  return (
    <header className="h-14 shrink-0 bg-[#161D2C] border-b border-[#2A3448] px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Breadcrumbs */}
      <nav className="flex items-center gap-2 pl-10 lg:pl-0 text-sm">
        {breadcrumbs.map((b, i) => {
          const isLast = i === breadcrumbs.length - 1;
          return (
            <React.Fragment key={i}>
              {i > 0 && <span className="text-[#71778A]">/</span>}
              {isLast ? (
                <span className="font-semibold text-white">{b.label}</span>
              ) : (
                <Link
                  to={b.href || "#"}
                  className="text-[#B8BFD1] hover:text-white font-medium transition-colors"
                >
                  {b.label}
                </Link>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Right: Unified Notification Bell & User Dropdown */}
      <div className="flex items-center gap-3">
        <NotificationBell viewAllHref={notificationsHref} />

        <HeaderUserMenu
          initials={getInitials(user.fullName)}
          fullName={user.fullName || "Dr. Anjali Joshi"}
          subtitle={getRoleLabel(user.role)}
          email={user.email}
          menuItems={[
            {
              label: "Dashboard",
              to: dashboardHref,
              icon: <LayoutDashboard className="h-3.5 w-3.5 text-slate-500" />,
            },
            {
              label: "Notifications",
              to: notificationsHref,
              icon: <Bell className="h-3.5 w-3.5 text-slate-500" />,
            },
          ]}
          onLogout={handleLogout}
        />
      </div>
    </header>
  );
};

export default AdminHeader;
