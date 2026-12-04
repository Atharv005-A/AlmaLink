import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "@/api/auth.api";
import { NotificationBell } from "@/components/common/NotificationBell";
import { HeaderUserMenu } from "@/components/common/HeaderUserMenu";
import { User } from "lucide-react";

interface AlumniHeaderProps {
  breadcrumbs?: { label: string; href?: string }[];
}

export const AlumniHeader: React.FC<AlumniHeaderProps> = ({
  breadcrumbs = [{ label: "My account", href: "/alumni/home" }, { label: "Home & contributions" }],
}) => {
  const navigate = useNavigate();

  let user: {
    fullName?: string;
    email?: string;
    role?: string;
    program?: string;
    graduationYear?: number;
  } = {
    fullName: "Aarav Deshmukh",
    email: "aarav.deshmukh@gmail.com",
    role: "ALUMNI",
    program: "MCA",
    graduationYear: 2018,
  };
  try {
    const raw = localStorage.getItem("almalink_user");
    if (raw) {
      const parsed = JSON.parse(raw);
      user = {
        fullName: parsed.fullName || "Aarav Deshmukh",
        email: parsed.email || "aarav.deshmukh@gmail.com",
        role: parsed.role || "ALUMNI",
        program: parsed.program || "MCA",
        graduationYear: parsed.graduationYear || 2024,
      };
    }
  } catch {}

  const getInitials = (name?: string) => {
    if (!name) return "AD";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {}
    navigate("/login");
  };

  return (
    <header className="h-14 bg-[#161D2C] border-b border-[#2A3448] px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Breadcrumbs */}
      <nav className="flex items-center gap-2 pl-10 lg:pl-0 text-sm">
        {breadcrumbs.map((crumb, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-[#71778A]">/</span>}
              {crumb.href && !isLast ? (
                <Link
                  to={crumb.href}
                  className="text-[#B8BFD1] hover:text-white font-medium transition-colors"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className={isLast ? "font-semibold text-white" : "text-[#B8BFD1]"}>
                  {crumb.label}
                </span>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Right: Unified Notification Bell & User Dropdown */}
      <div className="flex items-center gap-3">
        <NotificationBell viewAllHref="/alumni/notifications" />

        <HeaderUserMenu
          initials={getInitials(user.fullName)}
          fullName={user.fullName || "Aarav Deshmukh"}
          subtitle={`${user.program || "MCA"} · Class of ${user.graduationYear || 2024}`}
          email={user.email}
          menuItems={[
            {
              label: "My Profile",
              to: "/alumni/profile",
              icon: <User className="h-3.5 w-3.5 text-slate-500" />,
            },
          ]}
          onLogout={handleLogout}
        />
      </div>
    </header>
  );
};

export default AlumniHeader;
