import type { Metadata } from "next";
import Link from "next/link";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";
import { CreateAssessmentForm } from "@/features/instructor/components/create-assessment-form";
import styles from "@/features/instructor/components/instructor-editor.module.css";

export const metadata: Metadata = {
  title: "New assessment | E-Learning System",
  description: "Create a quiz for this course.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default async function NewAssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <InstructorCourseWorkspace
      courseId={id}
      showCounts={false}
      tab="assessments"
      title="New assessment"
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
        <CreateAssessmentForm courseId={id} />
      </div>
    </InstructorCourseWorkspace>
  );
}
