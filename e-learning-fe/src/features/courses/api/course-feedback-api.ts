import { apiRequest } from "@/lib/api/client";
import type {
  CourseFeedbackPage,
  CourseRatingSummary,
} from "../types/course-feedback";

const MAX_RATING_BATCH_SIZE = 50;

export async function getPublicCourseRatings(courseIds: string[]) {
  const ids = [...new Set(courseIds)];
  const requests: Promise<CourseRatingSummary[]>[] = [];

  for (let offset = 0; offset < ids.length; offset += MAX_RATING_BATCH_SIZE) {
    const batch = ids.slice(offset, offset + MAX_RATING_BATCH_SIZE);
    const query = new URLSearchParams({ ids: batch.join(",") });
    requests.push(
      apiRequest<CourseRatingSummary[]>(
        `/courses/public/feedback/ratings?${query}`,
        {
          cache: "no-store",
          credentials: "omit",
          timeoutMs: 2000,
        },
      ).catch(() => []),
    );
  }

  const ratings = (await Promise.all(requests)).flat();
  return new Map(ratings.map((rating) => [rating.courseId, rating]));
}

export function getPublicCourseFeedback(
  slug: string,
  page: number,
  limit: number,
) {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return apiRequest<CourseFeedbackPage>(
    `/courses/public/${encodeURIComponent(slug)}/feedback?${query}`,
    { cache: "no-store", credentials: "omit", timeoutMs: 5000 },
  );
}
