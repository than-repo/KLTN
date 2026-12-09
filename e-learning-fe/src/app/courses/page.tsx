import type { Metadata } from "next";
import { Suspense } from "react";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import {
  getPublicCategoryTree,
  getPublicCourses,
} from "@/features/courses/api/course-api";
import { CourseCatalogState } from "@/features/courses/components/course-catalog-state";
import { CourseFilterSummary } from "@/features/courses/components/course-filter-summary";
import { CourseFilters } from "@/features/courses/components/course-filters";
import { CourseGrid } from "@/features/courses/components/course-grid";
import { CoursePagination } from "@/features/courses/components/course-pagination";
import { CourseSearch } from "@/features/courses/components/course-search";
import { CoursesHeader } from "@/features/courses/components/courses-header";
import {
  buildSelectableCategoryGroups,
  flattenCategoryGroups,
  getCourseFilterError,
  parsePublicCourseQuery,
} from "@/features/courses/utils/course-data";
import { FooterSection } from "../_components/sections/footer-section";
import { footerContent } from "../_components/home-content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Courses | E-Learning System",
  description: "Browse public courses by search, category, level, and price.",
};

type CoursesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const navLinks = [{ href: "/courses", label: "Courses" }];

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const resolvedSearchParams = await searchParams;
  const query = parsePublicCourseQuery(resolvedSearchParams);
  const filterError = getCourseFilterError(query);
  const { categories, courses, error } = await getCatalogData(query, filterError);
  const categoryGroups = buildSelectableCategoryGroups(categories);
  const categoryOptions = flattenCategoryGroups(categoryGroups);

  return (
    <main className="min-h-screen bg-surface-pearl text-foreground">
      <PublicNavbar
        brandLabel="E-Learning System"
        links={navLinks}
        showSearch={false}
      />
      <CoursesHeader total={courses?.meta.total ?? null} />

      <section className="mx-auto grid w-full max-w-[1440px] gap-4 px-5 py-4 sm:px-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-6 lg:px-12 lg:py-10">
        <div className="min-w-0 rounded-lg border border-border bg-card p-3 shadow-sm lg:col-start-2 lg:row-start-1 lg:p-4">
          <Suspense fallback={null}>
            <CourseSearch
              key={query.search ?? ""}
              initialValue={query.search}
            />
          </Suspense>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start">
          <Suspense fallback={null}>
            <CourseFilters categoryGroups={categoryGroups} query={query} />
          </Suspense>
        </aside>

        <div className="grid min-w-0 gap-4 lg:col-start-2 lg:row-start-2 lg:gap-5">
          <CourseFilterSummary categories={categoryOptions} query={query} />

          {filterError ? (
            <CourseCatalogState message={filterError} title="Check your filters" />
          ) : error ? (
            <CourseCatalogState
              message="The course catalog could not be loaded. Please try again in a moment."
              title="Courses are unavailable"
            />
          ) : (
            <>
              <CourseGrid courses={courses?.data ?? []} />
              {courses ? (
                <CoursePagination meta={courses.meta} query={query} />
              ) : null}
            </>
          )}
        </div>
      </section>

      <FooterSection
        brand={footerContent.brand}
        groups={footerContent.groups}
      />
    </main>
  );
}

async function getCatalogData(
  query: ReturnType<typeof parsePublicCourseQuery>,
  filterError: string | null,
) {
  const [courses, categories] = await Promise.allSettled([
    filterError ? Promise.resolve(null) : getPublicCourses(query),
    getPublicCategoryTree(),
  ]);

  return {
    categories: categories.status === "fulfilled" ? categories.value : [],
    courses: courses.status === "fulfilled" ? courses.value : null,
    error: courses.status === "rejected",
  };
}
