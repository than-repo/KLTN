"use client";

import { Search } from "lucide-react";
import { useState, type ReactNode } from "react";

import type { AdaptivePathAssessment } from "../../types/learning-course";
import styles from "../learning-workspace.module.css";
import { SyllabusAssessmentName } from "./syllabus-assessment-link";
import { SyllabusSection, type SyllabusSectionData } from "./syllabus-section";

type SyllabusSectionsProps = {
  activeAssessmentId?: string;
  activeLessonId?: string;
  children?: ReactNode;
  completedLessons?: ReadonlySet<string>;
  courseAssessments?: AdaptivePathAssessment[];
  courseSlug: string;
  fullSyllabus?: boolean;
  nextLessonId?: string;
  onNavigate?: () => void;
  sections: SyllabusSectionData[];
};

export function SyllabusSections({
  activeAssessmentId,
  activeLessonId,
  children,
  completedLessons,
  courseAssessments = [],
  courseSlug,
  fullSyllabus,
  nextLessonId,
  onNavigate,
  sections,
}: SyllabusSectionsProps) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = (title: string) => title.toLowerCase().includes(query);
  const visibleSections = sections.flatMap((section) => {
    if (matches(section.title)) return [{ section, lessons: section.lessons }];

    const lessons = section.lessons.filter(
      (lesson) =>
        matches(lesson.title) ||
        lesson.assessments.some(({ title }) => matches(title)),
    );
    return lessons.length ? [{ section, lessons }] : [];
  });
  const visibleAssessments = courseAssessments.filter(({ title }) =>
    matches(title),
  );
  const hasItems = Boolean(sections.length || courseAssessments.length);
  const currentSection = sections.find(({ lessons }) =>
    lessons.some((lesson) =>
      activeAssessmentId
        ? lesson.assessments.some(({ id }) => id === activeAssessmentId)
        : lesson.id === (activeLessonId ?? nextLessonId),
    ),
  );
  const openSectionId = currentSection?.id ?? sections[0]?.id;

  return (
    <section
      aria-label={
        fullSyllabus ? "Full course syllabus" : "Adaptive learning path"
      }
    >
      {hasItems && (
        <label className={styles.syllabusSearch}>
          <Search aria-hidden="true" size={16} />
          <span className="sr-only">Search syllabus</span>
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search syllabus"
            type="search"
            value={search}
          />
        </label>
      )}
      {children}
      {query &&
        hasItems &&
        !visibleSections.length &&
        !visibleAssessments.length && (
          <p className={styles.outlineMessage} role="status">
            Nothing in the syllabus matches your search.
          </p>
        )}
      {visibleSections.map(({ section, lessons }) => (
        <SyllabusSection
          activeAssessmentId={activeAssessmentId}
          activeLessonId={activeLessonId}
          completedLessons={completedLessons}
          courseSlug={courseSlug}
          expandedByDefault={Boolean(query) || section.id === openSectionId}
          fullSyllabus={fullSyllabus}
          key={JSON.stringify([
            section.id,
            section.id === openSectionId,
            Boolean(query),
          ])}
          nextLessonId={nextLessonId}
          onNavigate={onNavigate}
          section={section}
          visibleLessons={lessons}
        />
      ))}
      {visibleAssessments.length > 0 && (
        <ul
          aria-label="Course-wide assessments"
          className={styles.outlineGroup}
        >
          {visibleAssessments.map((assessment) => (
            <li key={assessment.id}>
              <SyllabusAssessmentName
                active={assessment.id === activeAssessmentId}
                assessment={assessment}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
