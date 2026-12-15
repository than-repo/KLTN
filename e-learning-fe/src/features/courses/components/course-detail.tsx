import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { LearningSpotlight } from "@/components/layout/learning-spotlight";
import type { PublicCourse } from "../types/course";
import { CourseFacts } from "./course-facts";
import { CourseImage } from "./course-image";
import { CoursePrice } from "./course-price";
import { CourseCurriculumOutline } from "./course-curriculum-outline";
import styles from "./course-detail.module.css";

type CourseDetailProps = {
  course: PublicCourse;
  enrollmentNotice?: string;
  enrollmentPanel?: ReactNode;
};

export function CourseDetail({
  course,
  enrollmentNotice,
  enrollmentPanel,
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
              <CourseFacts course={course} />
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
                <a
                  className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:underline"
                  href="#course-reviews"
                >
                  Read learner reviews
                </a>
              </div>
              <CourseImage course={course} uploadedOnly />
            </aside>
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
          <CourseCurriculumOutline courseSlug={course.slug} key={course.slug} />
          <a className={styles.overviewLink} href="#enrollment-options">
            View enrollment options
          </a>
        </div>
      </section>
    </>
  );
}
