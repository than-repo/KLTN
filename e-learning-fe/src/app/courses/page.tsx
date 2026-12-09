import { ArrowUp } from "lucide-react";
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
import styles from "@/features/courses/components/catalog.module.css";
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
  other: { "page-type": "software", "site-kind": "software" },
};

type CoursesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const navLinks = [{ href: "/courses", label: "Courses" }];

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const resolvedSearchParams = await searchParams;
  const query = parsePublicCourseQuery(resolvedSearchParams);
  const filterError = getCourseFilterError(query);
  const { categories, courses, error } = await getCatalogData(
    query,
    filterError,
  );
  const categoryGroups = buildSelectableCategoryGroups(categories);
  const categoryOptions = flattenCategoryGroups(categoryGroups);
  const total = courses?.meta.total;

  return (
    <>
      <PublicNavbar
        brandLabel="E-Learning System"
        className={`nav ${styles.navbar}`}
        leading={
          <a className={styles.skip} href="#catalog-main">
            Skip to content
          </a>
        }
        links={navLinks}
        showSearch={false}
      />
      <main
        className={styles.catalog}
        data-learning-catalog
        id="catalog-main"
        tabIndex={-1}
      >
        <CoursesHeader
          filters={
            <Suspense fallback={null}>
              <CourseFilters categoryGroups={categoryGroups} query={query} />
            </Suspense>
          }
        >
          <Suspense fallback={null}>
            <CourseSearch
              key={query.search ?? ""}
              initialValue={query.search}
            />
          </Suspense>
        </CoursesHeader>

        <section aria-labelledby="catalog-results">
          <div className={`wrap learning-wrap ${styles.resultsLayout}`}>
            <div className={styles.resultsHeading}>
              <h2 className={styles.resultsTitle} id="catalog-results">
                Course results
              </h2>
              {total !== undefined && (
                <span>
                  {total.toLocaleString("en")}{" "}
                  {total === 1 ? "course" : "courses"}
                </span>
              )}
            </div>
            <CourseFilterSummary categories={categoryOptions} query={query} />
            {filterError ? (
              <CourseCatalogState
                message={filterError}
                title="Check your filters"
              />
            ) : error ? (
              <CourseCatalogState
                message="The course catalog could not be loaded. Please try again in a moment."
                title="Courses are unavailable"
              />
            ) : (
              <CourseGrid
                className={styles.courseList}
                courses={courses?.data ?? []}
                headingLevel={3}
                layout="row"
                thumbnailPolicy="uploaded"
              />
            )}
            {courses && (
              <CoursePagination
                meta={courses.meta}
                query={query}
                preserveScroll
              />
            )}
          </div>
        </section>
      </main>

      <FooterSection
        brand={footerContent.brand}
        className={`closing ${styles.footer}`}
        closing={
          <div className={styles.footerClose}>
            <h2>Find your next course</h2>
            <a className={styles.resultLink} href="#course-search">
              Back to course search <ArrowUp aria-hidden="true" size={17} />
            </a>
          </div>
        }
        groups={footerContent.groups}
      />
    </>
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
