import { Check, ChevronDown, ClipboardList } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import type { SectionLessonsState } from "./learning-course-page";
import styles from "./learning-workspace.module.css";
import type {
  LearningAssessment,
  LearningLessonSummary,
  LearningPaginationMeta,
  LearningSectionSummary,
  LearningSkill,
} from "../types/learning-course";

type CourseCurriculumSidebarProps = {
  activeAssessmentId?: string;
  activeLessonId?: string;
  assessments?: LearningAssessment[];
  completedLessonIds: ReadonlySet<string>;
  courseSlug: string;
  isLoadingSections: boolean;
  onLessonClick?: () => void;
  onLoadSections: () => void;
  onLoadSectionLessons: (sectionId: string, page?: number) => void;
  sectionLessonsById: Record<string, SectionLessonsState>;
  sections: LearningSectionSummary[];
  sectionsError: boolean;
  sectionsMeta: LearningPaginationMeta | null;
  sectionCount: number;
  lessonCount: number;
};

function getOrderedAssessments(assessments: LearningAssessment[]) {
  return [...assessments].sort((firstAssessment, secondAssessment) => {
    if (firstAssessment.order !== secondAssessment.order) {
      return firstAssessment.order - secondAssessment.order;
    }

    return firstAssessment.title.localeCompare(secondAssessment.title);
  });
}

function getAssessmentMeta(assessment: LearningAssessment) {
  const parts: string[] = [];

  parts.push(`${assessment.totalPoints} pts`);

  if (assessment.timeLimitMinutes) {
    parts.push(`${assessment.timeLimitMinutes} min`);
  }

  if (assessment.maxAttempts) {
    parts.push(`${assessment.maxAttempts} attempts`);
  }

  return parts.join(" - ");
}

export function CourseCurriculumSidebar({
  activeAssessmentId,
  activeLessonId,
  assessments = [],
  completedLessonIds,
  courseSlug,
  isLoadingSections,
  onLessonClick,
  onLoadSections,
  onLoadSectionLessons,
  sectionLessonsById,
  sections,
  sectionsError,
  sectionsMeta,
  sectionCount,
  lessonCount,
}: CourseCurriculumSidebarProps) {
  const orderedAssessments = getOrderedAssessments(assessments);
  const hasAssessments = orderedAssessments.length > 0;

  return (
    <section className={styles.outline}>
      <div className="hidden items-start justify-between gap-4 lg:flex">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold leading-tight">
            Course outline
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {sectionCount} {sectionCount === 1 ? "section" : "sections"} ·{" "}
            {lessonCount} {lessonCount === 1 ? "lesson" : "lessons"}
          </p>
        </div>
      </div>

      {sectionsError ? (
        <p
          className="mt-4 rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-xs text-danger"
          role="alert"
        >
          Unable to load course sections.
        </p>
      ) : null}

      <nav
        aria-label="Course lessons and assessments"
        className="mt-4 grid gap-4"
      >
        {sections.map((section, sectionIndex) => {
          const lessonsState = sectionLessonsById[section.id];
          const lessons = lessonsState?.lessons ?? [];
          const hasActiveLesson = lessons.some(
            (lesson) => lesson.id === activeLessonId,
          );

          return (
            <details
              className={styles.outlineGroup}
              key={section.id}
              open={hasActiveLesson || sectionIndex === 0}
              onToggle={(event) => {
                if (event.currentTarget.open && !lessonsState) {
                  onLoadSectionLessons(section.id);
                }
              }}
            >
              <summary className={styles.outlineSummary}>
                <div className="flex items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-surface-pearl text-sm font-semibold">
                    {sectionIndex + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-sm font-semibold leading-snug">
                      {section.title}
                    </h3>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {section.lessonCount}{" "}
                      {section.lessonCount === 1 ? "lesson" : "lessons"}
                    </p>
                  </div>
                  <ChevronDown
                    aria-hidden="true"
                    className={styles.outlineChevron}
                    size={16}
                  />
                </div>
              </summary>

              {section.description ? (
                <p className="mt-3 whitespace-pre-line break-words border-l border-border pl-3 text-xs leading-5 text-muted-foreground">
                  {section.description}
                </p>
              ) : null}

              <div className="mt-3 grid gap-2">
                {lessonsState?.isLoading && lessons.length === 0 ? (
                  <LessonListNotice label="Loading lessons..." />
                ) : null}

                {lessonsState?.hasError ? (
                  <LessonListNotice isError label="Unable to load lessons." />
                ) : null}

                {lessonsState?.meta && lessons.length === 0 ? (
                  <LessonListNotice label="No lessons in this section." />
                ) : null}

                {lessons.map((lesson, lessonIndex) => {
                  const isActive = lesson.id === activeLessonId;
                  const isCompleted = completedLessonIds.has(lesson.id);
                  const lessonWithSkills = lesson as LearningLessonSummary & {
                    skills?: LearningSkill[];
                  };
                  const skills: LearningSkill[] = lessonWithSkills.skills ?? [];

                  return (
                    <Link
                      aria-current={isActive ? "page" : undefined}
                      className={styles.outlineLesson}
                      href={`/courses/${courseSlug}/learn?lesson=${encodeURIComponent(
                        lesson.id,
                      )}`}
                      key={lesson.id}
                      onClick={onLessonClick}
                    >
                      <span className="grid size-8 place-items-center rounded-md border border-border bg-surface-pearl text-xs font-semibold text-foreground">
                        {isCompleted ? (
                          <Check aria-hidden="true" size={16} />
                        ) : (
                          lessonIndex + 1
                        )}
                      </span>

                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold leading-snug">
                          {lesson.title}
                        </span>

                        <span className="mt-1 block text-xs text-muted-foreground">
                          {isActive && "Current lesson · "}
                          {lesson.fileCount}{" "}
                          {lesson.fileCount === 1 ? "file" : "files"}
                          {isCompleted && (
                            <span className="font-semibold text-emerald-800">
                              {" · Completed"}
                            </span>
                          )}
                        </span>

                        {skills.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {skills.slice(0, 3).map((skill) => (
                              <Badge
                                key={skill.id}
                                variant="action"
                                className="text-[10px] px-1.5 py-0.5"
                              >
                                {skill.canonicalName}
                              </Badge>
                            ))}
                            {skills.length > 3 && (
                              <Badge
                                variant="neutral"
                                className="text-[10px] px-1.5 py-0.5"
                              >
                                +{skills.length - 3}
                              </Badge>
                            )}
                          </div>
                        )}
                      </span>
                    </Link>
                  );
                })}

                {lessonsState &&
                (lessonsState.hasError || lessonsState.meta?.hasNextPage) ? (
                  <button
                    className="rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={lessonsState.isLoading}
                    onClick={() =>
                      onLoadSectionLessons(
                        section.id,
                        lessonsState.meta ? lessonsState.meta.page + 1 : 1,
                      )
                    }
                    type="button"
                  >
                    {lessonsState.isLoading
                      ? "Loading..."
                      : lessonsState.hasError
                        ? "Retry loading lessons"
                        : "Load more lessons"}
                  </button>
                ) : null}
              </div>
            </details>
          );
        })}

        {isLoadingSections && sections.length === 0 ? (
          <LessonListNotice label="Loading sections..." />
        ) : null}

        {sectionsError || sectionsMeta?.hasNextPage ? (
          <button
            className="rounded-md border border-border bg-background px-4 py-3 text-sm font-semibold transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isLoadingSections}
            onClick={onLoadSections}
            type="button"
          >
            {isLoadingSections
              ? "Loading sections..."
              : sectionsError
                ? "Retry loading sections"
                : "Load more sections"}
          </button>
        ) : null}

        {hasAssessments ? (
          <details
            className={styles.outlineGroup}
            open={Boolean(activeAssessmentId)}
          >
            <summary className={styles.outlineSummary}>
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-surface-pearl text-sm font-semibold">
                  <ClipboardList aria-hidden="true" size={16} />
                </span>

                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-sm font-semibold leading-snug">
                    Assessments
                  </h3>

                  <p className="mt-1 text-xs text-muted-foreground">
                    {orderedAssessments.length}{" "}
                    {orderedAssessments.length === 1
                      ? "assessment"
                      : "assessments"}
                  </p>
                </div>
                <ChevronDown
                  aria-hidden="true"
                  className={styles.outlineChevron}
                  size={16}
                />
              </div>
            </summary>

            <div className="mt-3">
              <Link
                className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold transition hover:border-primary/50 hover:text-primary"
                href={`/courses/${courseSlug}/learn?view=assessments`}
                onClick={onLessonClick}
              >
                <span>All assessments</span>
                <span className="text-xs text-muted-foreground">
                  {orderedAssessments.length}
                </span>
              </Link>
            </div>

            <div className="mt-3 grid gap-2">
              {orderedAssessments.map((assessment, assessmentIndex) => {
                const isActive = assessment.id === activeAssessmentId;

                return (
                  <Link
                    aria-current={isActive ? "page" : undefined}
                    className={[
                      "grid grid-cols-[32px_minmax(0,1fr)] gap-3 rounded-md border p-3 text-left transition-colors",
                      isActive
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card hover:border-primary/50",
                    ].join(" ")}
                    href={`/courses/${courseSlug}/learn?assessment=${encodeURIComponent(
                      assessment.id,
                    )}`}
                    key={assessment.id}
                    onClick={onLessonClick}
                  >
                    <span className="grid size-8 place-items-center rounded-md border border-border bg-surface-pearl text-xs font-semibold text-foreground">
                      Q
                    </span>

                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Quiz {assessmentIndex + 1}
                      </span>

                      <span className="mt-1 block break-words text-sm font-semibold leading-snug">
                        {assessment.title}
                      </span>

                      <span className="mt-1 block text-xs text-muted-foreground">
                        {getAssessmentMeta(assessment)}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </details>
        ) : null}
      </nav>
    </section>
  );
}

function LessonListNotice({
  isError = false,
  label,
}: {
  isError?: boolean;
  label: string;
}) {
  return (
    <p
      className={[
        "rounded-md border px-3 py-2 text-xs",
        isError
          ? "border-danger/20 bg-danger/5 text-danger"
          : "border-border bg-card text-muted-foreground",
      ].join(" ")}
      role={isError ? "alert" : undefined}
    >
      {label}
    </p>
  );
}
