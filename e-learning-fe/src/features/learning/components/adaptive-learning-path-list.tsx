import type { AdaptiveLearningPath } from "../types/learning-course";
import { SyllabusAssessmentLink } from "./learning-space/syllabus-assessment-link";
import { SyllabusSections } from "./learning-space/syllabus-sections";
import styles from "./learning-workspace.module.css";

type PathListProps = {
  activeAssessmentId?: string;
  activeLessonId?: string;
  completedLessons?: ReadonlySet<string>;
  courseSlug: string;
  error: boolean;
  isLoading: boolean;
  isQuizPending: boolean;
  isUpdating: boolean;
  nextLessonId?: string;
  onNavigate?: () => void;
  onRetry: () => void;
  path: AdaptiveLearningPath | null;
};

export function AdaptiveLearningPathList({
  activeAssessmentId,
  activeLessonId,
  completedLessons,
  courseSlug,
  error,
  isLoading,
  isQuizPending,
  isUpdating,
  nextLessonId,
  onNavigate,
  onRetry,
  path,
}: PathListProps) {
  const sections = path?.sections ?? [];
  const pending = path?.pendingAssessments ?? [];

  return (
    <SyllabusSections
      activeAssessmentId={activeAssessmentId}
      activeLessonId={activeLessonId}
      completedLessons={completedLessons}
      courseSlug={courseSlug}
      nextLessonId={nextLessonId}
      onNavigate={onNavigate}
      sections={sections}
    >
      {(isUpdating || isLoading) && (
        <p className={styles.outlineMessage} role="status">
          {isUpdating
            ? "Updating your learning path after the quiz…"
            : "Loading your learning path…"}
        </p>
      )}
      {isQuizPending && !isUpdating && (
        <div className={styles.outlineMessage}>
          <p role="status">Quiz feedback is still being processed.</p>
          <button className={styles.textLink} onClick={onRetry} type="button">
            Check again
          </button>
        </div>
      )}
      {error && (
        <div className={styles.outlineMessage}>
          <p className="text-danger" role="alert">
            The learning path could not be refreshed.
          </p>
          <button className={styles.textLink} onClick={onRetry} type="button">
            Try again
          </button>
        </div>
      )}
      {pending.length > 0 && (
        <section className={styles.outlineGroup}>
          <h3 className={styles.outlineLabel}>Pending assessments</h3>
          {pending.map((assessment) => (
            <SyllabusAssessmentLink
              active={assessment.id === activeAssessmentId}
              assessment={assessment}
              courseSlug={courseSlug}
              key={assessment.id}
              onNavigate={onNavigate}
            />
          ))}
        </section>
      )}
      {path && sections.length === 0 && pending.length === 0 && (
        <p className={styles.outlineMessage}>
          No lessons are currently recommended.
        </p>
      )}
    </SyllabusSections>
  );
}
