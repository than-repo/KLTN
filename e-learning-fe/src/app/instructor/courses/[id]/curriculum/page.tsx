import type { Metadata } from "next";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";

import { LazyCurriculumBuilder } from "@/features/instructor/components/curriculum-builder/LazyCurriculumBuilder";

export const metadata: Metadata = {
  title: "Curriculum Builder | E-Learning System",
  description: "Build sections, lessons and media for your course.",
  other: { "page-type": "software", "site-kind": "software" },
};

type InstructorCurriculumPageProps = {
  params: Promise<{ id: string }>;
};

export default async function InstructorCurriculumPage({
  params,
}: InstructorCurriculumPageProps) {
  const { id } = await params;

  return (
    <InstructorCourseWorkspace
      courseId={id}
      tab="curriculum"
      title="Curriculum"
    >
      <LazyCurriculumBuilder key={id} />
    </InstructorCourseWorkspace>
  );
}
