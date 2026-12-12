import type { Metadata } from "next";
import Link from "next/link";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";
import { EditAssessmentForm } from "@/features/instructor/components/edit-assessment-form";
import styles from "@/features/instructor/components/instructor-editor.module.css";

export const metadata: Metadata = {
  title: "Edit assessment | E-Learning System",
  description: "Update assessment settings before publishing.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default async function EditAssessmentPage({
  params,
}: {
  params: Promise<{ assessmentId: string; id: string }>;
}) {
  const { assessmentId, id } = await params;

  return (
    <InstructorCourseWorkspace
      courseId={id}
      showCounts={false}
      tab="assessments"
      title="Edit assessment"
    >
      <div className={styles.editor}>
        <div className={styles.toolbar}>
          <Link
            className={styles.secondary}
            href={`/instructor/courses/${id}/assessments`}
          >
            Back to Assessments
          </Link>
        </div>
        <EditAssessmentForm
          assessmentId={assessmentId}
          courseId={id}
          key={assessmentId}
        />
      </div>
    </InstructorCourseWorkspace>
  );
}
