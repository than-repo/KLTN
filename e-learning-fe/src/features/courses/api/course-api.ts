import { apiRequest } from "@/lib/api/client";
import { getSpringApiBaseUrl } from "@/lib/config/env";

import type {
  CategoryTreeNode,
  CourseOffer,
  PaginatedCourses,
  PublicCourse,
  PublicCourseQuery,
} from "../types/course";
import { buildPublicCourseQueryString } from "../utils/course-data";

const paymentDevHeaders: HeadersInit = { "ngrok-skip-browser-warning": "true" };

export async function getPublicCourses(query?: PublicCourseQuery) {
  const page = await apiRequest<PaginatedCourses>(
    `/courses/public${buildPublicCourseQueryString(query)}`,
    {
      method: "GET",
      timeoutMs: 10000,
    },
  );
  return { ...page, data: await withCourseOffers(page.data) };
}

export function getPublicCourseBySlug(slug: string) {
  return apiRequest<PublicCourse>(
    `/courses/public/${encodeURIComponent(slug)}`,
    {
      method: "GET",
      headers: paymentDevHeaders,
    },
  );
}

export async function getPublicCourseWithOfferBySlug(slug: string) {
  const course = await getPublicCourseBySlug(slug);
  const [withOffer] = await withCourseOffers([course]);
  return withOffer;
}

async function withCourseOffers(courses: PublicCourse[]) {
  const ids = [
    ...new Set(
      courses
        .filter((course) => (course.price ?? 0) > 0)
        .map((course) => course.id),
    ),
  ];
  if (!ids.length) return courses;

  const offers = new Map(
    (await fetchCourseOffers(ids)).map((offer) => [offer.courseId, offer]),
  );
  return courses.map((course) => {
    const offer = offers.get(course.id);
    return offer ? { ...course, offer } : course;
  });
}

async function fetchCourseOffers(ids: string[]) {
  try {
    const query = new URLSearchParams({ ids: ids.join(",") });
    const offers = await apiRequest<CourseOffer[]>(
      `${getSpringApiBaseUrl()}/api/public/course-offers?${query}`,
      {
        cache: "no-store",
        timeoutMs: 2000,
      },
    );
    return Array.isArray(offers) ? offers : [];
  } catch {
    // Keep the public catalog available when the pricing service is temporarily unavailable.
    return [];
  }
}

export function getPublicCoursesByIds(ids: string[], timeoutMs = 10000) {
  const query = new URLSearchParams({ ids: ids.join(",") });
  return apiRequest<PublicCourse[]>(`/courses/public/by-ids?${query}`, {
    method: "GET",
    timeoutMs,
  });
}

export async function getFeaturedCoursesOnSale(): Promise<PublicCourse[]> {
  try {
    const offers = await apiRequest<CourseOffer[]>(
      `${getSpringApiBaseUrl()}/api/public/course-offers/featured`,
      { cache: "no-store", timeoutMs: 2000 },
    );
    if (!Array.isArray(offers) || offers.length === 0) return [];

    const courses = await getPublicCoursesByIds(
      offers.map(({ courseId }) => courseId),
      2000,
    );
    const coursesById = new Map(courses.map((course) => [course.id, course]));
    return offers.flatMap((offer) => {
      const course = coursesById.get(offer.courseId);
      return course ? [{ ...course, offer }] : [];
    });
  } catch {
    return [];
  }
}

export function getPublicCategoryTree() {
  return apiRequest<CategoryTreeNode[]>("/courses/public/category-tree", {
    method: "GET",
    timeoutMs: 10000,
  });
}
