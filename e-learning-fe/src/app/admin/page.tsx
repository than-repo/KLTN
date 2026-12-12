import type { Metadata } from "next";

import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import { AdminDashboardClient } from "./admin-dashboard-client";

export const metadata: Metadata = {
  title: "Admin Dashboard | E-Learning System",
  description: "Manage users, categories, reviewer permissions, and payments.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function AdminDashboardPage() {
  return (
    <>
      <AdminPageHeading title="Admin Dashboard" />
      <AdminDashboardClient />
    </>
  );
}
