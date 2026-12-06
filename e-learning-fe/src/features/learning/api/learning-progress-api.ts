import { apiRequest } from "@/lib/api/client";
import { getSpringApiBaseUrl } from "@/lib/config/env";
import type {
  LearningCompletion,
  LearningCourseProgress,
  LearningLessonProgress,
  LearningPlayback,
} from "../types/learning-course";

export function getLearningCourseProgress(
  courseId: string,
  accessToken: string,
) {
  return apiRequest<LearningCourseProgress>(courseUrl(courseId) + "/progress", {
    accessToken,
    cache: "no-store",
    timeoutMs: 4000,
  });
}

export function getLearningLessonProgress(
  courseId: string,
  lessonId: string,
  accessToken: string,
  mediaId?: string,
) {
  const query = mediaId ? "?" + new URLSearchParams({ mediaId }) : "";
  return apiRequest<LearningLessonProgress>(
    lessonUrl(courseId, lessonId) + "/progress" + query,
    {
      accessToken,
      cache: "no-store",
      timeoutMs: 4000,
    },
  );
}

export function recordLessonVisit(
  courseId: string,
  lessonId: string,
  accessToken: string,
) {
  return apiRequest<void>(lessonUrl(courseId, lessonId) + "/visits", {
    accessToken,
    method: "POST",
  });
}

export function setLearningLessonCompletion(
  courseId: string,
  lessonId: string,
  accessToken: string,
  completed: boolean,
) {
  return apiRequest<LearningCompletion>(
    lessonUrl(courseId, lessonId) + "/completion",
    {
      accessToken,
      method: completed ? "PUT" : "DELETE",
    },
  );
}

export function saveLearningPlayback(
  courseId: string,
  lessonId: string,
  accessToken: string,
  body: Omit<LearningPlayback, "revision"> & { expectedRevision: number },
) {
  return apiRequest<LearningPlayback>(
    lessonUrl(courseId, lessonId) + "/playback",
    {
      accessToken,
      body,
      method: "PUT",
      keepalive: true,
    },
  );
}

function courseUrl(courseId: string) {
  return (
    getSpringApiBaseUrl() +
    "/api/learning/courses/" +
    encodeURIComponent(courseId)
  );
}

function lessonUrl(courseId: string, lessonId: string) {
  return courseUrl(courseId) + "/lessons/" + encodeURIComponent(lessonId);
}
