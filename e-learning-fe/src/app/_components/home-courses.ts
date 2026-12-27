import {
  getFeaturedCoursesOnSale,
  getPublicCourses,
} from "@/features/courses/api/course-api";
import {
  collectCourseBatch,
  type CourseFeed,
  type CourseBatch,
} from "./course-batch";
export type { CourseFeed, CourseBatch } from "./course-batch";

async function readPage(
  feed: CourseFeed,
  offset: number,
  limit: number,
): Promise<CourseBatch> {
  if (feed === "sale") return getFeaturedCoursesOnSale(offset, limit);

  const { data, meta } = await getPublicCourses({
    page: Math.floor(offset / limit) + 1,
    limit,
    sortDirection: "desc",
    sortField: "publishedAt",
  });
  return {
    data,
    total: meta.total,
    next: meta.hasNextPage && data.length ? offset + limit : null,
  };
}

export function loadCourseBatch(
  feed: CourseFeed,
  start = 0,
  exclude: string[] = [],
) {
  return collectCourseBatch(readPage, feed, start, exclude);
}
