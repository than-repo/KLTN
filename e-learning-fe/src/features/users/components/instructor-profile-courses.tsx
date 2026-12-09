import Link from "next/link";

import { getPublicCourses } from "@/features/courses/api/course-api";
import { CourseGrid } from "@/features/courses/components/course-grid";
import { CoursePagination } from "@/features/courses/components/course-pagination";

export async function InstructorProfileCourses({
  instructorId,
  page,
}: {
  instructorId: string;
  page: number;
}) {
  const limit = 6;
  const pathname = `/users/${encodeURIComponent(instructorId)}`;
  const result = await getPublicCourses({
    instructorId,
    limit,
    page,
    sortField: "publishedAt",
    sortDirection: "desc",
  }).catch(() => null);

  return (
    <section
      aria-labelledby="published-courses"
      className="mt-8 space-y-5 sm:mt-10"
    >
      <h2
        id="published-courses"
        className="border-l-2 border-primary pl-3 text-xl font-semibold tracking-tight sm:text-2xl"
      >
        Published courses
      </h2>
      {result === null ? (
        <p className="text-sm text-muted-foreground">
          Courses are temporarily unavailable.
        </p>
      ) : result.meta.total === 0 ? (
        <p className="text-sm text-muted-foreground">
          This instructor has no published courses yet.
        </p>
      ) : result.data.length === 0 ? (
        <Link
          className="text-sm font-semibold text-primary hover:underline"
          href={pathname}
        >
          Back to the first page of courses
        </Link>
      ) : (
        <>
          <CourseGrid compact courses={result.data} />
          <CoursePagination meta={result.meta} pathname={pathname} query={{}} />
        </>
      )}
    </section>
  );
}
