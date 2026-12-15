import { ArrowLeft, Flame, ListTree, Moon, Sun } from "lucide-react";
import Link from "next/link";
import type { RefObject } from "react";

import type { CourseStreak } from "../../api/adaptive-learning-api";
import type { LearningCourseProgress } from "../../types/learning-course";
import { getDisplayedCourseProgress } from "../../utils/course-progress";
import styles from "../learning-workspace.module.css";

type LearningTopBarProps = {
  courseTitle: string;
  curriculumId: string;
  curriculumOpen: boolean;
  curriculumTrigger: RefObject<HTMLButtonElement | null>;
  onOpenCurriculum?: () => void;
  onRetryProgress?: () => void;
  onRetryStreak?: () => void;
  onToggleTheme: () => void;
  progress?: LearningCourseProgress | null;
  streak?: CourseStreak | null;
};

export function LearningTopBar({
  courseTitle,
  curriculumId,
  curriculumOpen,
  curriculumTrigger,
  onOpenCurriculum,
  onRetryProgress,
  onRetryStreak,
  onToggleTheme,
  progress,
  streak,
}: LearningTopBarProps) {
  return (
    <header className={styles.topBar}>
      <a className={styles.skipLink} href="#learning-content">
        Skip to learning content
      </a>
      <div className={styles.courseIdentity}>
        <Link
          aria-label="My courses"
          className={styles.backLink}
          href="/my-courses"
        >
          <ArrowLeft aria-hidden="true" size={18} />
          <span>My courses</span>
        </Link>
        <h1 className={styles.courseTitle} title={courseTitle}>
          {courseTitle}
        </h1>
      </div>
      <div className={styles.topBarActions}>
        {onRetryProgress && (
          <div className={styles.headerProgress}>
            <CourseProgressSummary
              progress={progress}
              onRetry={onRetryProgress}
            />
          </div>
        )}
        {onRetryStreak && (
          <StreakBadge onRetry={onRetryStreak} streak={streak} />
        )}
        <button
          aria-label="Toggle light or dark theme"
          className={styles.themeButton}
          onClick={onToggleTheme}
          type="button"
        >
          <Moon aria-hidden="true" className={styles.moonIcon} size={18} />
          <Sun aria-hidden="true" className={styles.sunIcon} size={18} />
        </button>
        {onOpenCurriculum && (
          <button
            aria-controls={curriculumOpen ? curriculumId : undefined}
            aria-expanded={curriculumOpen}
            aria-haspopup="dialog"
            aria-label="Open course syllabus"
            className={`${styles.completionButton} ${styles.outlineToggle}`}
            onClick={onOpenCurriculum}
            ref={curriculumTrigger}
            type="button"
          >
            <ListTree aria-hidden="true" size={18} />
            <span>Syllabus</span>
          </button>
        )}
      </div>
    </header>
  );
}

export function CourseProgressSummary({
  onRetry,
  progress,
}: {
  onRetry: () => void;
  progress?: LearningCourseProgress | null;
}) {
  if (progress === undefined) return null;
  if (progress === null) {
    return (
      <button className={styles.utilityButton} onClick={onRetry} type="button">
        Retry progress
      </button>
    );
  }

  const percentage = getDisplayedCourseProgress(progress.progressPercentage);

  return (
    <div className={styles.courseProgress}>
      <span>Course progress</span>
      <strong aria-hidden="true">{percentage}%</strong>
      <progress aria-label="Course progress" max={100} value={percentage} />
    </div>
  );
}

function StreakBadge({
  onRetry,
  streak,
}: {
  onRetry: () => void;
  streak?: CourseStreak | null;
}) {
  if (streak === undefined) {
    return (
      <span className={styles.streakBadge} role="status">
        <Flame aria-hidden="true" size={16} />
        <span>Loading streak…</span>
      </span>
    );
  }

  if (streak === null) {
    return (
      <button
        aria-label="Streak unavailable. Retry loading streak"
        className={`${styles.streakBadge} ${styles.streakRetry}`}
        onClick={onRetry}
        title="Retry loading streak"
        type="button"
      >
        <Flame aria-hidden="true" size={16} />
        <span>Streak unavailable</span>
      </button>
    );
  }

  const { currentDays } = streak;
  const goal = getStreakGoal(streak);

  return (
    <span className={styles.streakBadge} title={goal}>
      <Flame aria-hidden="true" size={16} />
      <span aria-hidden="true">{currentDays}d Streak</span>
      <span className="sr-only">
        {currentDays} day{currentDays === 1 ? "" : "s"} learning streak. {goal}.
      </span>
    </span>
  );
}

export function getStreakGoal({ todaySeconds, targetSeconds }: CourseStreak) {
  if (todaySeconds >= targetSeconds) return "Daily study goal reached";
  return `${Math.floor(todaySeconds / 60)}m ${todaySeconds % 60}s of ${targetSeconds / 60}m studied today`;
}
