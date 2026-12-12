import type { Metadata } from "next";

import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import { AdminReviewerCategoriesContent } from "@/features/admin/components/admin-reviewer-categories-content";

export const metadata: Metadata = {
  title: "Reviewer Authorizations | E-Learning System",
  description: "Choose which categories each reviewer can access.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function AdminReviewerCategoriesPage() {
  return (
    <>
      <AdminPageHeading
        title="Reviewer Authorizations"
        description="Choose which categories each reviewer can access."
      />
      <AdminReviewerCategoriesContent />
    </>
  );
}
