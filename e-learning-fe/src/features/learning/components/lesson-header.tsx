import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

import { LearningSpotlight } from "@/components/layout/learning-spotlight";

import type {
  LearningLessonDetail,
  LearningLessonSummary,
} from "../types/learning-course";
import styles from "./learning-workspace.module.css";

type LessonHeaderProps = {
  lesson: LearningLessonDetail;
  lessonNumber: number;
  sectionNumber?: number;
  sectionTitle: string;
};

type LessonNavigationProps = {
  courseSlug: string;
  nextLesson: Pick<LearningLessonSummary, "id" | "title"> | null;
  previousLesson: Pick<LearningLessonSummary, "id" | "title"> | null;
};

export function LessonHeader({
  lesson,
  lessonNumber,
  sectionNumber,
  sectionTitle,
}: LessonHeaderProps) {
  return (
    <section
      aria-labelledby="current-lesson-title"
      className={`hero ${styles.lessonHeading}`}
      data-enter
    >
      <LearningSpotlight className={styles.lessonHeadingInner}>
        <p className={styles.lessonPosition}>
          {sectionNumber ? `Section ${sectionNumber} · ` : ""}Lesson{" "}
          {lessonNumber}
          {sectionNumber ? ` · ${sectionTitle}` : ""}
        </p>
        <h2 id="current-lesson-title">{lesson.title}</h2>
      </LearningSpotlight>
    </section>
  );
}

export function LessonNavigation({
  courseSlug,
  nextLesson,
  previousLesson,
}: LessonNavigationProps) {
  if (!previousLesson && !nextLesson) return null;

  return (
    <nav aria-label="Lesson navigation" className={styles.lessonNavigation}>
      {previousLesson && (
        <Link href={getLessonHref(courseSlug, previousLesson.id)} rel="prev">
          <ArrowLeft aria-hidden="true" size={18} />
          <span>
            <small>Previous lesson</small>
            {previousLesson.title}
          </span>
        </Link>
      )}
      {nextLesson && (
        <Link href={getLessonHref(courseSlug, nextLesson.id)} rel="next">
          <span>
            <small>Next lesson</small>
            {nextLesson.title}
          </span>
          <ArrowRight aria-hidden="true" size={18} />
        </Link>
      )}
    </nav>
  );
}

function getLessonHref(courseSlug: string, lessonId: string) {
  return `/courses/${courseSlug}/learn?lesson=${encodeURIComponent(lessonId)}`;
}
