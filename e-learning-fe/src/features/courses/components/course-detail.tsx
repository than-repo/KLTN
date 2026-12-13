import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { LearningSpotlight } from "@/components/layout/learning-spotlight";
import type { PublicCourse } from "../types/course";
import {
  formatCourseDuration,
  formatCourseLanguage,
  formatCourseLevel,
} from "../utils/course-data";
import { CourseImage } from "./course-image";
import { CoursePrice } from "./course-price";
import { CourseCurriculumOutline } from "./course-curriculum-outline";
import { InstructorLinks } from "./instructor-links";
import styles from "./course-detail.module.css";

type CourseDetailProps = {
  course: PublicCourse;
  enrollmentNotice?: string;
  enrollmentPanel?: ReactNode;
  wishlistPanel?: ReactNode;
};

export function CourseDetail({
  course,
  enrollmentNotice,
  enrollmentPanel,
  wishlistPanel,
}: CourseDetailProps) {
  const categories = course.categories?.slice(0, 3) ?? [];
  const outcomes = course.whatYouWillLearn ?? [];
  const requirements = course.requirements ?? [];

  return (
    <>
      <section
        aria-labelledby="course-title"
        className={`hero ${styles.hero}`}
        data-enter
      >
        <div className="wrap learning-wrap">
          <LearningSpotlight className={`hero-text ${styles.heroGrid}`}>
            <div className={styles.intro}>
              <Link className={styles.backLink} href="/courses">
                <ArrowLeft aria-hidden="true" size={16} /> All courses
              </Link>
              <h1 id="course-title">{course.title}</h1>
              <p className={styles.summary}>{course.shortDescription}</p>
            </div>

            <aside
              aria-label="Course enrollment"
              id="enrollment-options"
              className={`panel ${styles.enrollment}`}
            >
              <div className={styles.enrollmentBody}>
                <p className={styles.price}>
                  <span className="sr-only">Course price </span>
                  <CoursePrice price={course.price} offer={course.offer} />
                </p>
                {enrollmentNotice && (
                  <p className={styles.notice} role="status">
                    {enrollmentNotice}
                  </p>
                )}
                {enrollmentPanel}
                {wishlistPanel}
              </div>
              <CourseImage course={course} uploadedOnly />
            </aside>
            <div className={styles.keyDetails}>
              {categories.length > 0 && (
                <ul
                  className={styles.categories}
                  aria-label="Course categories"
                >
                  {categories.map((category) => (
                    <li key={category.id}>{category.name}</li>
                  ))}
                </ul>
              )}
              <dl className={styles.facts}>
                <CourseFact label="Level">
                  {formatCourseLevel(course.level)}
                </CourseFact>
                <CourseFact label="Duration">
                  {formatCourseDuration(course.durationInMinutes)}
                </CourseFact>
                <CourseFact label="Language">
                  {formatCourseLanguage(course.language)}
                </CourseFact>
                <CourseFact label="Certificate">
                  {course.certificateEnabled ? "Included" : "Not included"}
                </CourseFact>
              </dl>
              <dl className={styles.instructors}>
                <CourseFact
                  label={
                    course.instructors && course.instructors.length > 1
                      ? "Instructors"
                      : "Instructor"
                  }
                >
                  <InstructorLinks instructors={course.instructors ?? []} />
                </CourseFact>
              </dl>
            </div>
          </LearningSpotlight>
        </div>
      </section>

      <section aria-labelledby="course-overview" className={styles.overview}>
        <div className="wrap learning-wrap">
          <h2 id="course-overview">Course overview</h2>
          <div className={styles.overviewGrid}>
            <div className={styles.description}>
              <h3>About this course</h3>
              <p>
                {course.description?.trim()
                  ? course.description
                  : "A full course description is not available yet."}
              </p>
            </div>

            {(outcomes.length > 0 || requirements.length > 0) && (
              <div className={styles.learning}>
                {outcomes.length > 0 && (
                  <div>
                    <h3>What you’ll learn</h3>
                    <ul className={styles.outcomes}>
                      {outcomes.map((item, index) => (
                        <li key={index}>
                          <Check aria-hidden="true" size={18} /> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {requirements.length > 0 && (
                  <div>
                    <h3>Requirements</h3>
                    <ul className={styles.requirements}>
                      {requirements.map((item, index) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
          <section
            aria-labelledby="course-curriculum"
            className="mt-8 grid gap-4"
          >
            <h3 className="text-xl font-semibold" id="course-curriculum">
              Course curriculum
            </h3>
            <CourseCurriculumOutline
              courseSlug={course.slug}
              key={course.slug}
            />
          </section>
          <a className={styles.overviewLink} href="#enrollment-options">
            View enrollment options
          </a>
        </div>
      </section>
    </>
  );
}

function CourseFact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
