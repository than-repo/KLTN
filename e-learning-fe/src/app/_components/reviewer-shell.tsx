import type { ReactNode } from "react";

import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import catalogStyles from "@/features/courses/components/catalog.module.css";
import { reviewerNavLinks } from "@/features/reviewer/utils/reviewer-nav";
import { LearningLibraryShell } from "./learning-library-shell";

export function ReviewerShell({
  children,
  page,
  title,
}: {
  children: ReactNode;
  page: string;
  title: string;
}) {
  return (
    <LearningLibraryShell
      compact
      links={reviewerNavLinks}
      page={page}
      title={title}
    >
      <RoleProtectedRoute allowedRoles={["REVIEWER"]} fallbackHref="/">
        <section aria-label={title}>
          <div className={`wrap learning-wrap ${catalogStyles.resultsLayout}`}>
            {children}
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
