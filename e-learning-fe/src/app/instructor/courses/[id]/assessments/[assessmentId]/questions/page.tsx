import type { Metadata } from "next";
import Link from "next/link";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";
import { AssessmentQuestionsManager } from "@/features/instructor/components/assessment-questions-manager";
import styles from "@/features/instructor/components/instructor-editor.module.css";

export const metadata: Metadata = {
  title: "Assessment questions | E-Learning System",
  description: "Manage questions, answers, and skills for this assessment.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default async function AssessmentQuestionsPage({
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
      title="Assessment questions"
    >
      <div className={styles.editor}>
        <div className={styles.toolbar}>
          <Link
            className={styles.secondary}
            href={`/instructor/courses/${id}/assessments`}
          >
            Back to Assessments
          </Link>
          <Link
            className={styles.secondary}
            href={`/instructor/courses/${id}/assessments/${assessmentId}/edit`}
          >
            Edit assessment
          </Link>
        </div>
        <AssessmentQuestionsManager
          assessmentId={assessmentId}
          courseId={id}
          key={assessmentId}
        />
      </div>
    </InstructorCourseWorkspace>
  );
}
