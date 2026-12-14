import type { ReactNode } from "react";

import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import catalogStyles from "@/features/courses/components/catalog.module.css";
import styles from "@/features/instructor/components/curriculum-builder/curriculum.module.css";
import {
  InstructorCourseTabs,
  type InstructorCourseTab,
} from "@/features/instructor/components/instructor-course-tabs";
import { instructorNavLinks } from "@/features/instructor/utils/instructor-nav";
import { LearningLibraryShell } from "./learning-library-shell";

export function InstructorCourseWorkspace({
  children,
  courseId,
  tab,
  title,
}: {
  children: ReactNode;
  courseId: string;
  tab: InstructorCourseTab;
  title: string;
}) {
  return (
    <LearningLibraryShell
      compact
      links={instructorNavLinks}
      page={tab}
      showSearch
      title={title}
      titleClassName={styles.workspaceTitle}
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]} fallbackHref="/">
        <section aria-label={`${title} workspace`}>
          <div className={`wrap learning-wrap ${catalogStyles.resultsLayout}`}>
            <InstructorCourseTabs courseId={courseId} currentTab={tab} />
            {children}
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
