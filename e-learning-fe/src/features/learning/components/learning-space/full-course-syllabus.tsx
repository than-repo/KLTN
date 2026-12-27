import type { FullSyllabusData } from "../../hooks/use-learning-syllabus";
import styles from "../learning-workspace.module.css";
import { SyllabusSections } from "./syllabus-sections";

type FullCourseSyllabusProps = {
  activeAssessmentId?: string;
  activeLessonId?: string;
  completedLessons?: ReadonlySet<string>;
  courseSlug: string;
  onNavigate?: () => void;
  onRetry: () => void;
  syllabus?: FullSyllabusData | null;
};

export function FullCourseSyllabus({
  activeAssessmentId,
  activeLessonId,
  completedLessons,
  courseSlug,
  onNavigate,
  onRetry,
  syllabus,
}: FullCourseSyllabusProps) {
  if (syllabus === undefined) {
    return (
      <p className={styles.outlineMessage} role="status">
        Loading the full syllabus…
      </p>
    );
  }

  if (syllabus === null) {
    return (
      <div className={styles.outlineMessage}>
        <p className="text-danger" role="alert">
          Could not load the full syllabus.
        </p>
        <button className={styles.textLink} onClick={onRetry} type="button">
          Try again
        </button>
      </div>
    );
  }

  const { sections, courseAssessments } = syllabus;

  return (
    <SyllabusSections
      activeAssessmentId={activeAssessmentId}
      activeLessonId={activeLessonId}
      completedLessons={completedLessons}
      courseAssessments={courseAssessments}
      courseSlug={courseSlug}
      fullSyllabus
      onNavigate={onNavigate}
      sections={sections}
    >
      {!sections.length && !courseAssessments.length && (
        <p className={styles.outlineMessage}>The full syllabus is empty.</p>
      )}
    </SyllabusSections>
  );
}
