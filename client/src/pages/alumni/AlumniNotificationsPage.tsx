import React from "react";
import { AlumniSidebar } from "@/components/layout/AlumniSidebar";
import { AlumniHeader } from "@/components/layout/AlumniHeader";
import { NotificationFeed } from "@/components/common/NotificationFeed";

export const AlumniNotificationsPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      <AlumniSidebar activeNav="notifications" />

      <div className="flex-1 flex flex-col min-w-0">
        <AlumniHeader
          breadcrumbs={[{ label: "My account", href: "/alumni/home" }, { label: "Notifications" }]}
        />

        <main className="flex-1 p-6 sm:p-8 max-w-6xl w-full mx-auto">
          <NotificationFeed
            title="Notifications"
            subtitle="Updates regarding your profile verification, event invitations, and campus contributions."
          />
        </main>
      </div>
    </div>
  );
};

export default AlumniNotificationsPage;
