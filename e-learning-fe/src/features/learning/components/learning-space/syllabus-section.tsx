import {
  ChevronDown,
  Circle,
  CircleCheck,
  CircleDot,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { AdaptivePathLesson } from "../../types/learning-course";
import { getLessonHref } from "../../utils/learning-course";
import { LessonPathLabels } from "../lesson-path-labels";
import styles from "../learning-workspace.module.css";
import {
  SyllabusAssessmentLink,
  SyllabusAssessmentName,
} from "./syllabus-assessment-link";
import { SyllabusRow } from "./syllabus-row";

export type SyllabusLessonData = Omit<AdaptivePathLesson, "lessonIndex">;

export type SyllabusSectionData = {
  id: string;
  title: string;
  lessons: SyllabusLessonData[];
};

type SyllabusSectionProps = {
  section: SyllabusSectionData;
  visibleLessons: SyllabusLessonData[];
  completedLessons?: ReadonlySet<string>;
  courseSlug: string;
  expandedByDefault: boolean;
  fullSyllabus?: boolean;
  activeLessonId?: string;
  activeAssessmentId?: string;
  nextLessonId?: string;
  onNavigate?: () => void;
};

export function SyllabusSection({
  activeAssessmentId,
  activeLessonId,
  completedLessons,
  courseSlug,
  expandedByDefault,
  fullSyllabus,
  nextLessonId,
  onNavigate,
  section,
  visibleLessons,
}: SyllabusSectionProps) {
  const [expanded, setExpanded] = useState(expandedByDefault);
  const numberCompleted = section.lessons.filter(({ id }) =>
    completedLessons?.has(id),
  ).length;
  const total = section.lessons.length;

  return (
    <details
      className={`${styles.outlineGroup} group`}
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary className={styles.outlineSummary}>
        <span className="min-w-0">
          <span className="block wrap-anywhere">{section.title}</span>
          <span
            className={styles.sectionCount}
            data-complete={Boolean(total && numberCompleted === total)}
          >
            {completedLessons
              ? `${numberCompleted}/${total} completed`
              : `${total} ${total === 1 ? "lesson" : "lessons"}`}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="shrink-0 group-open:rotate-180"
          size={16}
        />
      </summary>
      <ul className={styles.syllabusLessons}>
        {visibleLessons.map((lesson) => (
          <SyllabusLesson
            active={lesson.id === activeLessonId}
            activeAssessmentId={activeAssessmentId}
            completed={Boolean(completedLessons?.has(lesson.id))}
            courseSlug={courseSlug}
            fullSyllabus={fullSyllabus}
            key={lesson.id}
            lesson={lesson}
            onNavigate={onNavigate}
            recommended={lesson.id === nextLessonId}
          />
        ))}
      </ul>
    </details>
  );
}

function SyllabusLesson({
  active,
  activeAssessmentId,
  completed,
  courseSlug,
  fullSyllabus,
  lesson,
  onNavigate,
  recommended,
}: {
  active: boolean;
  activeAssessmentId?: string;
  completed: boolean;
  courseSlug: string;
  fullSyllabus?: boolean;
  lesson: SyllabusLessonData;
  onNavigate?: () => void;
  recommended: boolean;
}) {
  const locked = fullSyllabus && !completed;
  const Icon = completed
    ? CircleCheck
    : locked
      ? Lock
      : active
        ? CircleDot
        : Circle;

  return (
    <li>
      <SyllabusRow
        active={active}
        href={locked ? undefined : getLessonHref(courseSlug, lesson.id)}
        onNavigate={onNavigate}
      >
        <Icon
          aria-hidden="true"
          className={styles.lessonStatusIcon}
          data-completed={completed}
          size={16}
        />
        <span className="grid min-w-0 gap-1.5">
          <span className="wrap-anywhere">{lesson.title}</span>
          {completed && <span className="sr-only">Completed</span>}
          {locked && <span className="sr-only">Incomplete lesson</span>}
          {!fullSyllabus && (
            <LessonPathLabels isNext={recommended} reasons={lesson.reasons} />
          )}
        </span>
      </SyllabusRow>
      {!fullSyllabus && lesson.relatedLessons.length > 0 && (
        <details className={styles.relatedLessons}>
          <summary>Related lessons</summary>
          <ul>
            {lesson.relatedLessons.map((related) => (
              <li key={related.lessonId}>
                <Link
                  className={styles.textLink}
                  href={getLessonHref(courseSlug, related.lessonId)}
                  onClick={onNavigate}
                >
                  {related.title}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      {lesson.assessments.map((assessment) => (
        <div className={styles.nestedAssessment} key={assessment.id}>
          {locked ? (
            <SyllabusAssessmentName
              active={assessment.id === activeAssessmentId}
              assessment={assessment}
            />
          ) : (
            <SyllabusAssessmentLink
              active={assessment.id === activeAssessmentId}
              assessment={assessment}
              courseSlug={courseSlug}
              onNavigate={onNavigate}
            />
          )}
        </div>
      ))}
    </li>
  );
}
