import type { Metadata } from "next";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";

import { EditCourseForm } from "@/features/instructor/components/edit-course-form";

export const metadata: Metadata = {
  title: "Course Settings | E-Learning System",
  description: "Update course information before submitting it for review.",
  other: { "page-type": "software", "site-kind": "software" },
};

type EditInstructorCoursePageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditInstructorCoursePage({
  params,
}: EditInstructorCoursePageProps) {
  const { id } = await params;

  return (
    <InstructorCourseWorkspace
      courseId={id}
      tab="settings"
      title="Course Settings"
    >
      <EditCourseForm key={id} />
    </InstructorCourseWorkspace>
  );
}
