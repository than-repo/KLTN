import { Check, ClipboardList } from "lucide-react";
import Link from "next/link";
import type {
  AdaptiveLearningPath,
  AdaptivePathAssessment,
} from "../types/learning-course";
import styles from "./learning-workspace.module.css";

type PathListProps = {
  activeAssessmentId?: string;
  activeLessonId?: string;
  completedLessons: ReadonlySet<string>;
  courseSlug: string;
  error: boolean;
  isLoading: boolean;
  isQuizPending: boolean;
  isUpdating: boolean;
  onNavigate: () => void;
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
  onNavigate,
  onRetry,
  path,
}: PathListProps) {
  const learnHref = `/courses/${courseSlug}/learn`;

  function assessmentLink(assessment: AdaptivePathAssessment) {
    return (
      <Link
        aria-current={assessment.id === activeAssessmentId ? "page" : undefined}
        className={styles.outlineLesson}
        href={`${learnHref}?assessment=${encodeURIComponent(assessment.id)}`}
        key={assessment.id}
        onClick={onNavigate}
      >
        <ClipboardList aria-hidden="true" size={18} />
        <span className="grid gap-1">
          <span className="text-sm font-semibold">{assessment.title}</span>
          <span className="text-xs text-muted-foreground">
            {assessment.isCertificateQuiz ? "Certificate quiz" : "Quiz"}
          </span>
        </span>
      </Link>
    );
  }

  return (
    <section
      aria-label="Learning path"
      className={`${styles.outline} grid gap-4`}
    >
      <h2 className="text-xl font-semibold">Learning path</h2>
      {isUpdating ? (
        <p className="text-sm text-muted-foreground" role="status">
          Updating your learning path after the quiz…
        </p>
      ) : (
        isLoading && (
          <p className="text-sm text-muted-foreground" role="status">
            Loading your learning path…
          </p>
        )
      )}

      {isQuizPending && !isUpdating && (
        <div>
          <p className="text-sm text-muted-foreground" role="status">
            Quiz feedback is still being processed.
          </p>
          <button
            className="min-h-11 text-sm font-semibold text-primary underline"
            onClick={onRetry}
            type="button"
          >
            Check again
          </button>
        </div>
      )}

      {error && (
        <div>
          <p className="text-sm text-danger" role="alert">
            The learning path could not be refreshed.
          </p>
          <button
            className="min-h-11 text-sm font-semibold text-primary underline"
            onClick={onRetry}
            type="button"
          >
            Try again
          </button>
        </div>
      )}

      {path && (
        <>
          {path.sections.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {path.courseAssessments.length
                ? "Choose a course quiz to continue."
                : "No lessons are currently recommended."}
            </p>
          )}
          {path.sections.map((section) => (
            <section
              className={`${styles.outlineGroup} grid gap-2`}
              key={section.id}
            >
              <h3 className="px-2 text-sm font-semibold">{section.title}</h3>
              <ul className="grid gap-2">
                {section.lessons.map((lesson) => (
                  <li className="grid gap-2" key={lesson.id}>
                    <Link
                      aria-current={
                        lesson.id === activeLessonId ? "page" : undefined
                      }
                      className={styles.outlineLesson}
                      href={`${learnHref}?lesson=${encodeURIComponent(lesson.id)}`}
                      onClick={onNavigate}
                    >
                      <span className="grid size-8 place-items-center rounded-md border border-border bg-surface-pearl text-xs">
                        {completedLessons.has(lesson.id) ? (
                          <Check aria-label="Completed" size={16} />
                        ) : (
                          lesson.lessonIndex + 1
                        )}
                      </span>
                      <span className="grid min-w-0 gap-1">
                        <span className="break-words text-sm font-semibold">
                          {lesson.title}
                        </span>
                        {lesson.reasons.map((reason) => (
                          <span
                            className="text-xs text-muted-foreground"
                            key={reason.skillId}
                          >
                            {reason.action === "REFRESH_SKILL"
                              ? "Review"
                              : "Build"}{" "}
                            {reason.skillName}
                          </span>
                        ))}
                      </span>
                    </Link>
                    {lesson.relatedLessons.length > 0 && (
                      <details className="ml-5 rounded-md border border-border px-3 py-2 text-xs">
                        <summary className="cursor-pointer font-semibold">
                          Related lessons
                        </summary>
                        <ul className="mt-2 grid gap-2">
                          {lesson.relatedLessons.map((related) => (
                            <li key={related.lessonId}>
                              <Link
                                className="text-primary underline"
                                href={`${learnHref}?lesson=${encodeURIComponent(related.lessonId)}`}
                                onClick={onNavigate}
                              >
                                {related.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {lesson.assessments.length > 0 && (
                      <div className="ml-5 grid gap-2">
                        {lesson.assessments.map(assessmentLink)}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {(path.courseAssessments.length > 0 ||
            path.sections.some((section) =>
              section.lessons.some((lesson) => lesson.assessments.length > 0),
            )) && (
            <section className={`${styles.outlineGroup} grid gap-2`}>
              <h3 className="px-2 text-sm font-semibold">Course assessments</h3>
              {path.courseAssessments.map(assessmentLink)}
              <Link
                className="px-2 py-2 text-sm font-semibold text-primary underline"
                href={`${learnHref}?view=assessments`}
                onClick={onNavigate}
              >
                View all assessments
              </Link>
            </section>
          )}
        </>
      )}
    </section>
  );
}
