"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { getAdaptiveLearningPath } from "@/features/learning/api/adaptive-learning-api";
import { getLearningCourseProgress } from "@/features/learning/api/learning-progress-api";
import { getLessonHref } from "@/features/learning/utils/learning-course";
import { ApiError } from "@/lib/api/client";

export function useContinueLearning(accessToken: string | null) {
  const router = useRouter();
  const { invalidateSession } = useAuth();
  const request = useRef<AbortController>(null);
  const [openingCourseId, setOpeningCourseId] = useState<string>();
  const [error, setError] = useState<{ courseId: string; message: string }>();

  useEffect(() => () => request.current?.abort(), []);

  async function openCourse(courseId: string, courseSlug: string) {
    if (!accessToken) return;

    request.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setOpeningCourseId(courseId);
    setError(undefined);

    try {
      const [progress, path] = await Promise.all([
        getLearningCourseProgress(courseId, accessToken, signal),
        getAdaptiveLearningPath(courseId, accessToken, signal),
      ]);
      if (signal.aborted) return;

      const lessons = path.sections.flatMap(({ lessons }) => lessons);
      const lesson =
        lessons.find(({ id }) => id === progress.resumeLessonId) ?? lessons[0];

      if (lesson) {
        router.push(getLessonHref(courseSlug, lesson.id));
      } else if (
        path.courseAssessments.length ||
        path.pendingAssessments?.length
      ) {
        router.push(`/courses/${courseSlug}/learn?view=assessments`);
      } else {
        setError({
          courseId,
          message: "No lessons are available in your learning path.",
        });
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError && error.statusCode === 401) {
        invalidateSession(accessToken);
      } else {
        setError({
          courseId,
          message: "Could not open your learning path. Try again.",
        });
      }
    } finally {
      if (!signal.aborted) {
        controller.abort();
        request.current = null;
        setOpeningCourseId(undefined);
      }
    }
  }

  return { error, openCourse, openingCourseId };
}
