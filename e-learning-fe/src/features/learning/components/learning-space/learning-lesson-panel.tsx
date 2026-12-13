import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import type {
  AdaptivePathLesson,
  LearningLessonDetail,
  LearningLessonProgress,
} from "../../types/learning-course";
import { pickPrimaryFile } from "../../utils/learning-course";
import styles from "../learning-workspace.module.css";
import { LessonContentViewer } from "../lesson-content-viewer";
import { LessonHeader } from "../lesson-header";
import { LessonTabs } from "../lesson-tabs";

export type LearningLessonResult = {
  id: string;
  lesson: LearningLessonDetail | null;
  progress: LearningLessonProgress | null;
  error: "not-found" | "error" | null;
};

type LearningLessonPanelProps = {
  accessToken: string;
  completed: boolean;
  courseId: string;
  courseSlug: string;
  finished: boolean;
  finishError: boolean;
  finishPending: boolean;
  isRecommendedNext: boolean;
  isReview: boolean;
  next?: AdaptivePathLesson;
  onFinish: () => void;
  onRetry: () => void;
  pathLesson?: AdaptivePathLesson;
  previous?: AdaptivePathLesson;
  result?: LearningLessonResult;
  sectionIndex?: number;
  sectionTitle?: string;
  visitFailed: boolean;
};

export function LearningLessonPanel({
  accessToken,
  completed,
  courseId,
  courseSlug,
  finished,
  finishError,
  finishPending,
  isRecommendedNext,
  isReview,
  next,
  onFinish,
  onRetry,
  pathLesson,
  previous,
  result,
  sectionIndex,
  sectionTitle,
  visitFailed,
}: LearningLessonPanelProps) {
  if (!result) return <LessonLoadingState />;
  if (!result.lesson) {
    return (
      <LessonLoadFailed
        courseSlug={courseSlug}
        missing={result.error === "not-found"}
        onRetry={onRetry}
      />
    );
  }

  const { lesson, progress } = result;
  const primaryFile = pickPrimaryFile(lesson.files);

  return (
    <div className={styles.lesson}>
      <Link
        className={`${styles.backLink} justify-self-start`}
        href={`/courses/${courseSlug}/learn`}
      >
        <ArrowLeft aria-hidden="true" size={16} /> Learning path
      </Link>
      <LessonContentViewer
        accessToken={accessToken}
        courseId={courseId}
        file={primaryFile}
        lesson={lesson}
        progress={progress}
      />
      <LessonHeader
        completed={completed}
        courseSlug={courseSlug}
        isRecommendedNext={isRecommendedNext}
        isReview={isReview}
        lesson={lesson}
        mediaType={primaryFile?.type}
        next={next}
        onFinish={onFinish}
        pending={finishPending}
        previous={previous}
        recommendationReasons={pathLesson?.reasons}
        sectionIndex={sectionIndex}
        sectionTitle={sectionTitle}
      />
      {(finished || finishError || visitFailed || !progress) && (
        <div className={styles.lessonFeedback}>
          {finished && (
            <p role="status">
              Lesson activity saved.
              {Boolean(lesson.skills?.length) &&
                " Linked skills count toward course progress when mastered in quizzes."}
            </p>
          )}
          {finishError && (
            <p role="alert">Could not save lesson activity. Try again.</p>
          )}
          {visitFailed && (
            <p role="status">Could not save this as your last opened lesson.</p>
          )}
          {!progress && (
            <p role="status">Could not load saved lesson progress.</p>
          )}
        </div>
      )}
      <LessonTabs
        assessments={pathLesson?.assessments}
        courseSlug={courseSlug}
        lesson={lesson}
      />
    </div>
  );
}

function LessonLoadingState() {
  return (
    <section
      aria-busy="true"
      className={`${styles.stageCard} grid gap-4`}
      role="status"
    >
      <span className="sr-only">Loading lesson…</span>
      <div className="h-5 w-32 rounded-md bg-muted" />
      <div className="aspect-video rounded-md bg-muted" />
      <div className="h-16 rounded-md bg-muted" />
    </section>
  );
}

function LessonLoadFailed({
  courseSlug,
  missing,
  onRetry,
}: {
  courseSlug: string;
  missing: boolean;
  onRetry: () => void;
}) {
  return (
    <section className={`${styles.stageCard} text-center`}>
      <h2 className="text-2xl font-semibold" role="alert">
        {missing
          ? "This lesson is unavailable."
          : "Unable to load this lesson."}
      </h2>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button
          className={styles.completionButton}
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
        <Link
          className={styles.utilityButton}
          href={`/courses/${courseSlug}/learn`}
        >
          Back to learning path
        </Link>
      </div>
    </section>
  );
}
