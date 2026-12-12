import type { Metadata } from "next";

import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import { AdminUsersContent } from "@/features/admin/components/admin-users-content";

export const metadata: Metadata = {
  title: "User Management | E-Learning System",
  description: "Manage accounts, roles, and verification.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function AdminUsersPage() {
  return (
    <>
      <AdminPageHeading
        title="User Management"
        description="Manage accounts, roles, and verification."
      />
      <AdminUsersContent />
    </>
  );
}
