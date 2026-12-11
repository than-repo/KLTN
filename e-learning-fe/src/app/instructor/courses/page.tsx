import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { ButtonLink } from "@/components/ui/button-link";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import styles from "@/features/courses/components/catalog.module.css";
import { InstructorCoursesContent } from "@/features/instructor/components/instructor-courses-content";
import { instructorNavLinks } from "@/features/instructor/utils/instructor-nav";

export const metadata: Metadata = {
  title: "My Courses | E-Learning System",
  description: "Create, review and manage the courses you instruct.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function InstructorCoursesPage() {
  return (
    <LearningLibraryShell
      compact
      links={instructorNavLinks}
      page="instructor-courses"
      showSearch
      title="My Courses"
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]} fallbackHref="/">
        <section aria-label="Instructor courses">
          <div className={`wrap learning-wrap ${styles.resultsLayout}`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
              <ButtonLink
                className="text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                href="/instructor"
                variant="ghost"
              >
                Back to Dashboard
              </ButtonLink>
              <ButtonLink
                className="gap-2 text-sm font-semibold hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                href="/instructor/courses/new"
              >
                <Plus aria-hidden="true" size={16} />
                Create Course
              </ButtonLink>
            </div>
            <InstructorCoursesContent />
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
