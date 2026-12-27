import type { PublicCourse } from "@/features/courses/types/course";

export type CourseFeed = "sale" | "latest";
export type CourseBatch = {
  data: PublicCourse[];
  next: number | null;
  total?: number;
};

const limit = 6;
type PageReader = (
  feed: CourseFeed,
  offset: number,
  limit: number,
) => Promise<CourseBatch>;

// The cursor points to the first unread item, even mid-page after filtering.
export async function collectCourseBatch(
  read: PageReader,
  feed: CourseFeed,
  start = 0,
  exclude: string[] = [],
): Promise<CourseBatch> {
  const seen = new Set(exclude);
  const data: PublicCourse[] = [];
  let next: number | null = start;
  let total: number | undefined;
  let previousPage: string | undefined;
  do {
    const offset: number = next;
    const base = offset - (offset % limit);
    const page = await read(feed, base, limit);
    // An older pricing server can ignore offset and repeat the first page.
    const signature = page.data.map((course) => course.id).join(",");
    if (signature && signature === previousPage)
      return { data, next: null, total };
    previousPage = signature;
    total ??= page.total;
    next = page.next;
    for (let i = offset - base; i < page.data.length; i++) {
      const course = page.data[i];
      if (seen.has(course.id) || (feed === "latest" && course.offer)) continue;
      seen.add(course.id);
      data.push(course);
      if (data.length === limit) {
        if (i + 1 < page.data.length) next = base + i + 1;
        break;
      }
    }
  } while (next !== null && data.length < limit);
  return { data, next, total };
}
