import type { Metadata } from "next";
import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";
import { ReorderSections } from "@/features/instructor/components/curriculum-builder/reorder-sections";

export const metadata: Metadata = {
  title: "Reorder Sections | E-Learning System",
};

export default async function ReorderSectionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <InstructorCourseWorkspace
      courseId={id}
      tab="curriculum"
      title="Reorder sections"
    >
      <ReorderSections key={id} courseId={id} />
    </InstructorCourseWorkspace>
  );
}
