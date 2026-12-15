import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import {
  getFeaturedCoursesOnSale,
  getPublicCategoryTree,
  getPublicCourses,
} from "@/features/courses/api/course-api";
import { getPublicCourseRatings } from "@/features/courses/api/course-feedback-api";
import type {
  CategoryTreeNode,
  PaginatedCourses,
  PublicCourseQuery,
} from "@/features/courses/types/course";

import { brandLabel, footerContent, navLinks } from "./home-content";
import styles from "./home-page.module.css";
import {
  CoursesOnSaleSection,
  FeaturedCoursesSection,
} from "./sections/featured-courses-section";
import { FooterSection } from "./sections/footer-section";
import { HeroSection } from "./sections/hero-section";

const featuredCourseQuery: PublicCourseQuery = {
  limit: 6,
  page: 1,
  sortDirection: "desc",
  sortField: "publishedAt",
};

export async function HomePage() {
  const [{ categories, courses, error }, saleCourses] = await Promise.all([
    getHomeCatalogData(),
    getFeaturedCoursesOnSale(),
  ]);
  const topCategories = categories.slice(0, 10);
  const latestCourses = courses?.data ?? [];
  const ratings = await getPublicCourseRatings(
    [...latestCourses, ...saleCourses].map((course) => course.id),
  );

  return (
    <>
      <PublicNavbar
        brandLabel={brandLabel}
        className={`nav ${styles.navbar}`}
        leading={
          <a className={styles.skip} href="#home-main">
            Skip to content
          </a>
        }
        links={navLinks}
        showSearchLabel
      />
      <main
        className={styles.page}
        data-learning-home
        data-type="software"
        id="home-main"
        tabIndex={-1}
      >
        <HeroSection publishedCount={courses?.meta.total} />
        <CoursesOnSaleSection courses={saleCourses} ratings={ratings} />
        <FeaturedCoursesSection
          categories={topCategories}
          courses={latestCourses}
          isUnavailable={error}
          ratings={ratings}
        />
      </main>
      <FooterSection
        brand={footerContent.brand}
        groups={footerContent.groups}
        showRoles={(courses?.data.length ?? 0) <= 3}
      />
    </>
  );
}

async function getHomeCatalogData() {
  try {
    const [courses, categories] = await Promise.all([
      getPublicCourses(featuredCourseQuery),
      getPublicCategoryTree(),
    ]);

    return {
      categories,
      courses,
      error: false,
    };
  } catch {
    return {
      categories: [] as CategoryTreeNode[],
      courses: null as PaginatedCourses | null,
      error: true,
    };
  }
}
