import Link from "next/link";
import { ArrowUpRight, ChevronDown, LibraryBig } from "lucide-react";
import { CourseCard } from "@/features/courses/components/course-card";
import type {
  CategoryTreeNode,
  PublicCourse,
} from "@/features/courses/types/course";
import type { CourseRating } from "@/features/courses/types/course-feedback";
import { CategorySection } from "./category-section";
import { RoleSection } from "./role-section";
import styles from "../home-page.module.css";

type RatedCourses = {
  courses: PublicCourse[];
  ratings: ReadonlyMap<string, CourseRating>;
};

type FeaturedCoursesSectionProps = RatedCourses & {
  categories: CategoryTreeNode[];
  isUnavailable: boolean;
};

export function CoursesOnSaleSection({ courses, ratings }: RatedCourses) {
  if (!courses.length) return null;

  const firstRow = courses.slice(0, 3);
  const remainingCourses = courses.slice(3);

  return (
    <section
      aria-labelledby="courses-on-sale-title"
      className={`${styles.featured} ${styles.onSale}`}
      data-has-courses="true"
      id="courses-on-sale"
    >
      <div className={`wrap ${styles.wrap}`}>
        <h2 id="courses-on-sale-title">Courses on Sale</h2>
        <CourseRow courses={firstRow} ratings={ratings} />
        {remainingCourses.length > 0 && (
          <details className={styles.moreSaleCourses}>
            <summary className={styles.textLink}>
              More courses on sale <ChevronDown aria-hidden="true" size={16} />
            </summary>
            <CourseRow courses={remainingCourses} ratings={ratings} />
          </details>
        )}
      </div>
    </section>
  );
}

export function FeaturedCoursesSection({
  categories,
  courses,
  isUnavailable,
  ratings,
}: FeaturedCoursesSectionProps) {
  const hasCourses = !isUnavailable && courses.length > 0;
  const firstRow = courses.slice(0, 3);
  const secondRow = courses.slice(3);

  return (
    <>
      <section
        aria-labelledby="featured-courses-title"
        className={styles.featured}
        data-has-courses={hasCourses}
        id="featured-courses"
      >
        <div className={`wrap ${styles.wrap}`}>
          <div className={styles.sectionHead}>
            <div>
              <h2 id="featured-courses-title">Latest courses</h2>
              <p>Compare course levels, instructors, and prices.</p>
            </div>
            <Link className={styles.textLink} href="/courses">
              View all courses <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
          <CategorySection
            categories={categories}
            isUnavailable={isUnavailable}
          />
          {hasCourses ? (
            <CourseRow courses={firstRow} ratings={ratings} />
          ) : (
            <div className={styles.courseState}>
              <LibraryBig aria-hidden="true" size={30} strokeWidth={1.5} />
              <h3>
                {isUnavailable
                  ? "Courses are temporarily unavailable"
                  : "No published courses yet"}
              </h3>
              <p>
                {isUnavailable
                  ? "Open the catalog to try loading courses again."
                  : "New courses will appear here when they’re published."}
              </p>
            </div>
          )}
        </div>
      </section>
      {hasCourses && secondRow.length > 0 && (
        <section
          aria-labelledby="more-courses-title"
          className={`${styles.featured} ${styles.moreCourses}`}
          data-has-courses="true"
        >
          <div className={`wrap ${styles.wrap}`}>
            <h2 id="more-courses-title">More recent courses</h2>
            <CourseRow courses={secondRow} ratings={ratings} />
            <div className={styles.catalogRoles}>
              <RoleSection />
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function CourseRow({ courses, ratings }: RatedCourses) {
  return (
    <div className={styles.courseGrid}>
      {courses.map((course) => (
        <CourseCard
          compact
          course={course}
          key={course.id}
          rating={ratings.get(course.id)}
          thumbnailPolicy="uploaded"
        />
      ))}
    </div>
  );
}
