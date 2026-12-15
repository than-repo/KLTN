import { apiRequest } from "@/lib/api/client";
import type { PaginationMeta } from "../types/course";

export type CurriculumSection = {
  id: string;
  title: string;
  sectionIndex: number;
  lessonCount: number;
};

export type CurriculumLesson = {
  id: string;
  title: string;
  lessonIndex: number;
};

export type CurriculumPage<T> = {
  data: T[];
  meta: Pick<PaginationMeta, "hasNextPage" | "total">;
};

function curriculumPath(slug: string) {
  return `/courses/public/${encodeURIComponent(slug)}/curriculum`;
}

export function getCurriculumSections(
  slug: string,
  page: number,
  signal: AbortSignal,
) {
  return apiRequest<CurriculumPage<CurriculumSection>>(
    `${curriculumPath(slug)}?page=${page}`,
    { credentials: "omit", signal },
  );
}

export function getCurriculumLessons(
  slug: string,
  sectionId: string,
  page: number,
  signal: AbortSignal,
) {
  return apiRequest<CurriculumPage<CurriculumLesson>>(
    `${curriculumPath(slug)}/sections/${encodeURIComponent(sectionId)}/lessons?page=${page}`,
    { credentials: "omit", signal },
  );
}
