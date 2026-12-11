import type { Metadata } from "next";

import { InstructorCourseWorkspace } from "@/app/_components/instructor-course-workspace";

import { InstructorCourseSkillsPage } from "@/features/instructor/components/instructor-course-skills-page";

export const metadata: Metadata = {
  title: "Course Skills | E-Learning System",
  description: "Manage skills for your course.",
  other: { "page-type": "software", "site-kind": "software" },
};

type InstructorCourseSkillsPageProps = {
  params: Promise<{ id: string }>;
};

export default async function InstructorCourseSkillsRoute({
  params,
}: InstructorCourseSkillsPageProps) {
  const { id } = await params;

  return (
    <InstructorCourseWorkspace courseId={id} tab="skills" title="Course Skills">
      <InstructorCourseSkillsPage courseId={id} />
    </InstructorCourseWorkspace>
  );
}
