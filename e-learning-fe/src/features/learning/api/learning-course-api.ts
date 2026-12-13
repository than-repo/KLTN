import { apiRequest } from "@/lib/api/client";
import { getApiBaseUrl } from "@/lib/config/env";
import type {
  LearningCourseOverview,
  LearningLessonDetail,
  LearningSyllabus,
} from "../types/learning-course";

export function getLearningCourseOverview(
  courseId: string,
  accessToken: string,
) {
  return apiRequest<LearningCourseOverview>(
    buildLearningV2Url(`/learning/courses/${encodeURIComponent(courseId)}`),
    { accessToken },
  );
}

export function getLearningLessonDetail(
  courseId: string,
  lessonId: string,
  accessToken: string,
  signal?: AbortSignal,
) {
  return apiRequest<LearningLessonDetail>(
    buildLearningV2Url(
      `/learning/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
    ),
    { accessToken, signal },
  );
}

export function getLearningSyllabus(
  courseId: string,
  accessToken: string,
  signal: AbortSignal,
) {
  return apiRequest<LearningSyllabus>(
    buildLearningV2Url(
      `/learning/courses/${encodeURIComponent(courseId)}/syllabus`,
    ),
    { accessToken, cache: "no-store", signal },
  );
}

export function buildLearningV2Url(path: string) {
  const baseUrl = getApiBaseUrl();
  const v2BaseUrl = /\/v\d+$/i.test(baseUrl)
    ? baseUrl.replace(/\/v\d+$/i, "/v2")
    : `${baseUrl}/v2`;

  return `${v2BaseUrl}${path}`;
}
