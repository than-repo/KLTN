import type { Metadata } from "next";

import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import { AdminDashboardClient } from "./admin-dashboard-client";

export const metadata: Metadata = {
  title: "Admin Analytics | E-Learning System",
  description:
    "Track platform revenue, enrollments, learner signups, and course performance.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function AdminDashboardPage() {
  return (
    <>
      <AdminPageHeading title="Admin analytics" />
      <AdminDashboardClient />
    </>
  );
}
