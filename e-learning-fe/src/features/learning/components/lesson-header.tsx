import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import Link from "next/link";

import type {
  AdaptivePathLesson,
  LearningLessonDetail,
  LearningMediaType,
} from "../types/learning-course";
import { getLessonHref, mediaTypeLabels } from "../utils/learning-course";
import { LessonPathLabels } from "./lesson-path-labels";
import styles from "./learning-workspace.module.css";

type LessonHeaderProps = {
  completed: boolean;
  courseSlug: string;
  isRecommendedNext: boolean;
  isReview: boolean;
  lesson: LearningLessonDetail;
  mediaType?: LearningMediaType;
  next?: AdaptivePathLesson;
  onFinish: () => void;
  pending: boolean;
  previous?: AdaptivePathLesson;
  recommendationReasons?: AdaptivePathLesson["reasons"];
  sectionIndex?: number;
  sectionTitle?: string;
};

export function LessonHeader({
  completed,
  courseSlug,
  isRecommendedNext,
  isReview,
  lesson,
  mediaType,
  next,
  onFinish,
  pending,
  previous,
  recommendationReasons,
  sectionIndex,
  sectionTitle,
}: LessonHeaderProps) {
  const completionLabel = isReview
    ? "Finish review"
    : lesson.skills?.length
      ? null
      : "Mark complete";

  return (
    <section
      aria-labelledby="current-lesson-title"
      className={styles.lessonHeading}
    >
      <div className="min-w-0">
        <div className={styles.lessonMetadata}>
          <span>
            {sectionIndex === undefined
              ? null
              : `Section ${sectionIndex + 1} · `}
            Lesson {lesson.lessonIndex + 1}
            {sectionTitle ? ` · ${sectionTitle}` : null}
          </span>
          {mediaType && (
            <span className={styles.mediaBadge}>
              {mediaTypeLabels[mediaType]}
            </span>
          )}
          {completed && (
            <span className={styles.completedBadge}>
              <CircleCheck aria-hidden="true" size={14} /> Completed
            </span>
          )}
        </div>
        <h2 id="current-lesson-title">{lesson.title}</h2>
        <LessonPathLabels
          className="mt-2.5"
          isNext={isRecommendedNext}
          reasons={recommendationReasons}
        />
      </div>
      {(previous || completionLabel || next) && (
        <nav aria-label="Lesson actions" className={styles.lessonNavigation}>
          {previous && (
            <Link
              aria-label={`Previous lesson, ${previous.title}`}
              className={styles.utilityButton}
              href={getLessonHref(courseSlug, previous.id)}
              rel="prev"
              title={previous.title}
            >
              <ChevronLeft aria-hidden="true" size={18} /> Prev
            </Link>
          )}
          {completionLabel && (
            <button
              aria-busy={pending}
              className={styles.completionButton}
              disabled={pending}
              onClick={onFinish}
              type="button"
            >
              <CircleCheck aria-hidden="true" size={18} />
              {completionLabel}
            </button>
          )}
          {next && (
            <Link
              aria-label={`Next lesson, ${next.title}`}
              className={styles.utilityButton}
              href={getLessonHref(courseSlug, next.id)}
              rel="next"
              title={next.title}
            >
              Next <ChevronRight aria-hidden="true" size={18} />
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
