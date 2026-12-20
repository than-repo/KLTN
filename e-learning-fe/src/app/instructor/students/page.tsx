import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import { InstructorStudents } from "@/features/instructor/components/instructor-students";
import { instructorNavLinks } from "@/features/instructor/utils/instructor-nav";

export const metadata = { title: "Students | Instructor" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { courseId } = await searchParams;
  return (
    <LearningLibraryShell
      compact
      links={instructorNavLinks}
      page="instructor-students"
      title="Students"
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]} fallbackHref="/">
        <div className="wrap learning-wrap py-6 sm:py-8">
          <InstructorStudents
            initialId={typeof courseId === "string" ? courseId : undefined}
          />
        </div>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
