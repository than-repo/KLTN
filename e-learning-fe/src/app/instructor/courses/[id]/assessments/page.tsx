import type { Metadata } from "next";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";
import { InstructorAssessmentsContent } from "@/features/instructor/components/instructor-assessments-content";

export const metadata: Metadata = {
  title: "Course Assessments | E-Learning System",
  description: "Manage quizzes for this course.",
  other: { "page-type": "software", "site-kind": "software" },
};

type InstructorCourseAssessmentsPageProps = {
  params: Promise<{ id: string }>;
};

export default async function InstructorCourseAssessmentsPage({
  params,
}: InstructorCourseAssessmentsPageProps) {
  const { id } = await params;

  return (
    <InstructorCourseWorkspace
      courseId={id}
      tab="assessments"
      title="Course Assessments"
    >
      <InstructorAssessmentsContent key={id} courseId={id} />
    </InstructorCourseWorkspace>
  );
}
