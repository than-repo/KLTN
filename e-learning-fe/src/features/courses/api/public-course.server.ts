import { notFound } from "next/navigation";
import { cache } from "react";

import { ApiError } from "@/lib/api/client";

import { getCourseWithOffer, getPublicCourseBySlug } from "./course-api";

export const getPublicCourseForRender = cache(getPublicCourseBySlug);

export async function loadPublicCoursePage(slug: string) {
  try {
    const course = await getPublicCourseForRender(slug);
    return { course: await getCourseWithOffer(course) };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.statusCode === 404) notFound();
      if (error.statusCode === 429) {
        return {
          retryAfterSeconds: error.retryAfterSeconds ?? 15,
          rateLimitedAt: Date.now(),
        };
      }
    }
    throw error;
  }
}
