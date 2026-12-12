import type { Metadata } from "next";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import { InstructorPromotions } from "@/features/instructor/components/instructor-promotions";
import { instructorNavLinks } from "@/features/instructor/utils/instructor-nav";

export const metadata: Metadata = {
  title: "Promotions | E-Learning System",
  description: "Manage discount campaigns for your courses.",
};

export default function InstructorPromotionsPage() {
  return (
    <LearningLibraryShell
      compact
      links={instructorNavLinks}
      page="instructor-promotions"
      title="Promotions"
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]} fallbackHref="/">
        <div className="wrap learning-wrap py-6 sm:py-8">
          <InstructorPromotions />
        </div>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
