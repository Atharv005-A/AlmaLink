import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut } from "lucide-react";
import { ConfirmLogoutModal } from "./ConfirmLogoutModal";

export interface HeaderMenuItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

interface HeaderUserMenuProps {
  initials: string;
  fullName: string;
  subtitle: string;
  email?: string;
  menuItems?: HeaderMenuItem[];
  onLogout: () => void | Promise<void>;
}

export const HeaderUserMenu: React.FC<HeaderUserMenuProps> = ({
  initials,
  fullName,
  subtitle,
  email,
  menuItems = [],
  onLogout,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [dropdownOpen]);

  return (
    <div className="relative" ref={menuRef}>
      {/* Boxed Profile Pill matching Coordinator / Admin header style */}
      <button
        type="button"
        onClick={() => setDropdownOpen((prev) => !prev)}
        className="h-9 px-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center gap-2.5 text-left focus:outline-none transition-colors"
      >
        <div className="h-6 w-6 rounded-full bg-[#5D5FEF] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
          {initials}
        </div>
        <div className="hidden sm:block text-left leading-none">
          <p className="font-semibold text-white text-[12px] truncate max-w-[160px]">{fullName}</p>
          <p className="text-[10px] text-[#B8BFD1] mt-0.5 truncate max-w-[160px]">{subtitle}</p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-[#B8BFD1] hidden sm:block shrink-0" />
      </button>

      {/* Profile Dropdown Card */}
      {dropdownOpen && (
        <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white shadow-lg border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 text-slate-900">
          <div className="px-3.5 py-2 border-b border-slate-100">
            <p className="text-xs font-bold truncate text-slate-900">{fullName}</p>
            {email && <p className="text-[11px] text-slate-500 truncate">{email}</p>}
          </div>

          {menuItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}

          <button
            type="button"
            onClick={() => {
              setDropdownOpen(false);
              setShowLogoutConfirm(true);
            }}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors text-left"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      <ConfirmLogoutModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={async () => {
          await onLogout();
          setShowLogoutConfirm(false);
        }}
      />
    </div>
  );
};

export default HeaderUserMenu;
