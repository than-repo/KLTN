import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { ButtonLink } from "@/components/ui/button-link";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import { instructorNavLinks } from "@/features/instructor/utils/instructor-nav";
import { CourseGuide } from "./course-guide";

export const metadata: Metadata = {
  title: "How to create a course | Instructor",
  description:
    "Create a draft, plan lessons and submit your course for review.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function InstructorGuidePage() {
  return (
    <LearningLibraryShell
      compact
      links={instructorNavLinks}
      page="instructor-guide"
      title="How to create a course"
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]}>
        <div className="wrap learning-wrap pb-10">
          <div className="flex flex-wrap items-center justify-between gap-2 py-4 sm:py-6">
            <Link
              href="/instructor"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Dashboard
            </Link>
            <ButtonLink
              href="/instructor/courses/new"
              className="gap-2 font-semibold hover:bg-primary-focus"
            >
              <Plus size={16} aria-hidden="true" /> Create course
            </ButtonLink>
          </div>
          <CourseGuide />
        </div>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
