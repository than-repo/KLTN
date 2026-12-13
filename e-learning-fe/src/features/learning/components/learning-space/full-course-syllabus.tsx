import type { LearnerCourseAssessmentItem } from "@/features/assessments/types/assessment";

import type {
  AdaptivePathAssessment,
  LearningSyllabus,
} from "../../types/learning-course";
import { getAssessmentLessonId } from "../../utils/learning-course";
import styles from "../learning-workspace.module.css";
import { SyllabusSections } from "./syllabus-sections";

type FullCourseSyllabusProps = {
  activeAssessmentId?: string;
  activeLessonId?: string;
  completedLessons?: ReadonlySet<string>;
  courseSlug: string;
  onNavigate?: () => void;
  onRetry: () => void;
  syllabus?:
    | (LearningSyllabus & { assessments: LearnerCourseAssessmentItem[] })
    | null;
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

  const lessonIds = new Set(
    syllabus.sections.flatMap(({ lessons }) => lessons.map(({ id }) => id)),
  );
  const assessmentsByLesson = new Map<string, AdaptivePathAssessment[]>();
  const courseAssessments: AdaptivePathAssessment[] = [];

  for (const item of syllabus.assessments) {
    const assessment = {
      id: item.id,
      title: item.title,
      isCertificateQuiz: Boolean(item.isCertificateQuiz),
    };
    const lessonId = getAssessmentLessonId(item);
    if (lessonId && lessonIds.has(lessonId)) {
      const attached = assessmentsByLesson.get(lessonId);
      if (attached) attached.push(assessment);
      else assessmentsByLesson.set(lessonId, [assessment]);
    } else {
      courseAssessments.push(assessment);
    }
  }

  const sections = syllabus.sections.map((section) => ({
    ...section,
    lessons: section.lessons.map((lesson) => ({
      ...lesson,
      assessments: assessmentsByLesson.get(lesson.id) ?? [],
      reasons: [],
      relatedLessons: [],
    })),
  }));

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
