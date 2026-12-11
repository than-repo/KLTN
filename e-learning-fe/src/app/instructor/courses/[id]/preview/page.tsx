import type { Metadata } from "next";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";
import { CoursePreviewContent } from "@/features/instructor/components/course-preview-content";

export const metadata: Metadata = {
  title: "Preview Course | E-Learning System",
  description: "Review your course before submitting it for approval.",
  other: { "page-type": "software", "site-kind": "software" },
};

type PreviewInstructorCoursePageProps = {
  params: Promise<{ id: string }>;
};

export default async function PreviewInstructorCoursePage({
  params,
}: PreviewInstructorCoursePageProps) {
  const { id } = await params;

  return (
    <InstructorCourseWorkspace
      courseId={id}
      tab="preview"
      title="Course Preview"
    >
      <CoursePreviewContent courseId={id} key={id} />
    </InstructorCourseWorkspace>
  );
}
