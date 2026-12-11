import type { Metadata } from "next";
import { Suspense } from "react";

import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import styles from "@/features/courses/components/catalog.module.css";
import { MyCoursesContent } from "@/features/enrollments/components/my-courses-content";
import { LearningLibraryShell } from "../_components/learning-library-shell";

export const metadata: Metadata = {
  title: "My Courses | E-Learning System",
  description: "View courses you are enrolled in.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function MyCoursesPage() {
  return (
    <LearningLibraryShell page="my-courses" title="My Courses">
      <RoleProtectedRoute allowedRoles={["LEARNER"]} fallbackHref="/courses">
        <section aria-label="Your enrollments">
          <div className={`wrap learning-wrap ${styles.resultsLayout}`}>
            <Suspense fallback={<MyCoursesLoading />}>
              <MyCoursesContent />
            </Suspense>
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}

function MyCoursesLoading() {
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 text-muted-foreground"
      role="status"
    >
      Loading your courses...
    </div>
  );
}
