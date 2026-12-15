"use client";

import { BookOpenText, ChevronDown } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  getCurriculumLessons,
  getCurriculumSections,
  type CurriculumPage,
  type CurriculumSection,
} from "../api/course-curriculum-api";
import styles from "./course-curriculum-outline.module.css";

export function CourseCurriculumOutline({
  courseSlug,
}: {
  courseSlug: string;
}) {
  const load = useCallback(
    (page: number, signal: AbortSignal) =>
      getCurriculumSections(courseSlug, page, signal),
    [courseSlug],
  );
  const pages = useCurriculumPages(load);
  const lessonCount = pages.items.reduce(
    (total, section) => total + section.lessonCount,
    0,
  );

  return (
    <section aria-labelledby="course-curriculum" className={styles.curriculum}>
      <div className={styles.heading}>
        <h3 id="course-curriculum">Course curriculum</h3>
        {pages.total > 0 && (
          <p className={styles.totals}>
            <span>
              {pages.total} {pages.total === 1 ? "section" : "sections"}
            </span>
            {pages.items.length === pages.total && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {lessonCount} {lessonCount === 1 ? "lesson" : "lessons"}
                </span>
              </>
            )}
          </p>
        )}
      </div>
      {pages.items.length > 0 && (
        <ol className={styles.sections} role="list">
          {pages.items.map((section, index) => (
            <li key={section.id}>
              <CurriculumSectionRow
                courseSlug={courseSlug}
                position={index + 1}
                section={section}
              />
            </li>
          ))}
        </ol>
      )}
      <PageControls {...pages.controls} moreLabel="Load more sections" />
      {pages.empty && (
        <p className={styles.state}>The course outline is empty.</p>
      )}
    </section>
  );
}

function CurriculumSectionRow({
  courseSlug,
  position,
  section,
}: {
  courseSlug: string;
  position: number;
  section: CurriculumSection;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <details
      className={styles.section}
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className={styles.sectionSummary}>
        <span className={styles.position} aria-hidden="true">
          {String(position).padStart(2, "0")}
        </span>
        <span className={styles.sectionLabel}>
          <span className={styles.sectionTitle}>{section.title}</span>
          <span className={styles.sectionCount}>
            {section.lessonCount}{" "}
            {section.lessonCount === 1 ? "lesson" : "lessons"}
          </span>
        </span>
        <ChevronDown aria-hidden="true" className={styles.chevron} size={18} />
      </summary>
      {opened && (
        <CurriculumLessonList courseSlug={courseSlug} sectionId={section.id} />
      )}
    </details>
  );
}

function CurriculumLessonList({
  courseSlug,
  sectionId,
}: {
  courseSlug: string;
  sectionId: string;
}) {
  const load = useCallback(
    (page: number, signal: AbortSignal) =>
      getCurriculumLessons(courseSlug, sectionId, page, signal),
    [courseSlug, sectionId],
  );
  const pages = useCurriculumPages(load);

  return (
    <div className={styles.lessonPanel}>
      {pages.items.length > 0 && (
        <ol className={styles.lessons} role="list">
          {pages.items.map((lesson) => (
            <li key={lesson.id}>
              <BookOpenText aria-hidden="true" size={16} strokeWidth={1.7} />
              <span>{lesson.title}</span>
            </li>
          ))}
        </ol>
      )}
      <PageControls {...pages.controls} moreLabel="Load more lessons" />
      {pages.empty && (
        <p className={styles.state}>This section has no lessons.</p>
      )}
    </div>
  );
}

function useCurriculumPages<T extends { id: string }>(
  load: (page: number, signal: AbortSignal) => Promise<CurriculumPage<T>>,
) {
  const [request, setRequest] = useState({ page: 1 });
  const [result, setResult] = useState<{
    request: typeof request;
    items: T[];
    hasNextPage: boolean;
    total: number;
    error: boolean;
  }>();
  const pending = result?.request !== request;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void load(request.page, signal).then(
      ({ data, meta }) => {
        if (signal.aborted) return;
        setResult((previous) => {
          const previousItems =
            request.page === 1 ? [] : (previous?.items ?? []);
          const items = new Map(
            [...previousItems, ...data].map((item) => [item.id, item]),
          );
          return {
            request,
            items: [...items.values()],
            hasNextPage: meta.hasNextPage,
            total: meta.total,
            error: false,
          };
        });
      },
      () => {
        if (!signal.aborted)
          setResult((previous) => ({
            request,
            items: previous?.items ?? [],
            hasNextPage: previous?.hasNextPage ?? false,
            total: previous?.total ?? 0,
            error: true,
          }));
      },
    );
    return () => controller.abort();
  }, [load, request]);

  const items = result?.items ?? [];
  return {
    items,
    total: result?.total ?? 0,
    empty: !pending && !result?.error && items.length === 0,
    controls: {
      pending,
      error: !pending && Boolean(result?.error),
      hasNextPage: Boolean(result?.hasNextPage),
      onLoad: () =>
        setRequest({ page: request.page + (result?.error ? 0 : 1) }),
    },
  };
}

function PageControls({
  pending,
  error,
  hasNextPage,
  onLoad,
  moreLabel,
}: {
  pending: boolean;
  error: boolean;
  hasNextPage: boolean;
  onLoad: () => void;
  moreLabel: string;
}) {
  if (pending)
    return (
      <p className={styles.state} role="status">
        Loading outline…
      </p>
    );
  if (!error && !hasNextPage) return null;

  return (
    <div>
      {error && (
        <p className="text-sm text-danger" role="alert">
          The outline could not be loaded.
        </p>
      )}
      <button className={styles.loadMore} onClick={onLoad} type="button">
        {error ? "Try again" : moreLabel}
      </button>
    </div>
  );
}
