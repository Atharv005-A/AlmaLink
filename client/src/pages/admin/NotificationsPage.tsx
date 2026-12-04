import React from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { NotificationFeed } from "@/components/common/NotificationFeed";

export const NotificationsPage: React.FC = () => {
  let isCoordinator = window.location.pathname.startsWith("/coordinator");
  try {
    const raw = localStorage.getItem("almalink_user");
    if (raw) {
      const parsed = JSON.parse(raw);
      isCoordinator = parsed.role === "CELL_COORDINATOR";
    }
  } catch {}

  const rootHref = isCoordinator ? "/coordinator/dashboard" : "/admin/dashboard";
  const rootLabel = isCoordinator ? "Cell Workspace" : "Workspace";

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col lg:flex-row">
      <AdminSidebar activeNav="notifications" />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader
          breadcrumbs={[{ label: rootLabel, href: rootHref }, { label: "Notification Center" }]}
        />

        <main className="flex-1 p-6 sm:p-8 max-w-[1280px] w-full">
          <NotificationFeed
            title="Notification Center"
            subtitle="Stay updated with alumni registrations, staff activations, and institutional activity updates."
          />
        </main>
      </div>
    </div>
  );
};

export default NotificationsPage;
