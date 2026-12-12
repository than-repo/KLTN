import type { Metadata } from "next";

import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import { AdminCategoriesContent } from "@/features/admin/components/admin-categories-content";

export const metadata: Metadata = {
  title: "Course Categories | E-Learning System",
  description: "Organize the course catalog and set category visibility.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function AdminCategoriesPage() {
  return (
    <>
      <AdminPageHeading
        title="Course Categories"
        description="Organize the course catalog and set category visibility."
      />
      <AdminCategoriesContent />
    </>
  );
}
