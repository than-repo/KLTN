import type { Metadata } from "next";
import Link from "next/link";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import catalogStyles from "@/features/courses/components/catalog.module.css";
import { instructorNavLinks } from "@/features/instructor/utils/instructor-nav";
import { CreateCourseForm } from "@/features/instructor/components/create-course-form";
import styles from "@/features/instructor/components/instructor-editor.module.css";

export const metadata: Metadata = {
  title: "Create course | E-Learning System",
  description: "Create a draft and add the details learners will see.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function CreateInstructorCoursePage() {
  return (
    <LearningLibraryShell
      compact
      links={instructorNavLinks}
      page="create-course"
      showSearch
      title="Create course"
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]} fallbackHref="/">
        <section aria-label="Course creation">
          <div className={`wrap learning-wrap ${catalogStyles.resultsLayout}`}>
            <div className={styles.editor}>
              <div className={styles.toolbar}>
                <Link className={styles.secondary} href="/instructor/courses">
                  Back to My Courses
                </Link>
              </div>
              <CreateCourseForm />
            </div>
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
