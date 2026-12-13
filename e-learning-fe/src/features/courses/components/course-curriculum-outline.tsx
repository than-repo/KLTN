"use client";

import { ChevronDown } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  getCurriculumLessons,
  getCurriculumSections,
  type CurriculumPage,
  type CurriculumSection,
} from "../api/course-curriculum-api";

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

  return (
    <div className="grid gap-2">
      {pages.items.map((section) => (
        <CurriculumSectionRow
          courseSlug={courseSlug}
          key={section.id}
          section={section}
        />
      ))}
      <PageControls {...pages.controls} moreLabel="Load more sections" />
      {pages.empty && (
        <p className="text-sm text-muted-foreground">
          The course outline is empty.
        </p>
      )}
    </div>
  );
}

function CurriculumSectionRow({
  courseSlug,
  section,
}: {
  courseSlug: string;
  section: CurriculumSection;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <details
      className="group rounded-lg border border-border bg-card"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="font-semibold">{section.title}</span>
        <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          {section.lessonCount}{" "}
          {section.lessonCount === 1 ? "lesson" : "lessons"}
          <ChevronDown
            aria-hidden="true"
            className="group-open:rotate-180"
            size={16}
          />
        </span>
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
    <div className="grid gap-2 border-t border-border px-4 py-3">
      {pages.items.length > 0 && (
        <ol className="grid gap-2 text-sm">
          {pages.items.map((lesson) => (
            <li key={lesson.id}>{lesson.title}</li>
          ))}
        </ol>
      )}
      <PageControls {...pages.controls} moreLabel="Load more lessons" />
      {pages.empty && (
        <p className="text-sm text-muted-foreground">
          This section has no lessons.
        </p>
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
            error: true,
          }));
      },
    );
    return () => controller.abort();
  }, [load, request]);

  const items = result?.items ?? [];
  return {
    items,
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
      <p className="text-sm text-muted-foreground" role="status">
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
      <button
        className="min-h-11 px-2 text-sm font-semibold text-primary underline"
        onClick={onLoad}
        type="button"
      >
        {error ? "Try again" : moreLabel}
      </button>
    </div>
  );
}
