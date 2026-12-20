import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import { AdminCourses } from "@/features/admin/components/admin-courses";

export const metadata = { title: "Courses | Administration" };

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { courseId } = await searchParams;
  return (
    <>
      <AdminPageHeading
        title="Courses"
        description="Browse the course catalog across all publication stages."
      />
      <AdminCourses
        initialId={typeof courseId === "string" ? courseId : undefined}
      />
    </>
  );
}
