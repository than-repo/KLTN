import { apiRequest } from "@/lib/api/client";
import type { AdaptiveLearningPath } from "../types/learning-course";

function adaptivePath(courseId: string) {
  return `/learner/course/${encodeURIComponent(courseId)}/adaptive-learning`;
}

export function getAdaptiveLearningPath(
  courseId: string,
  accessToken: string,
  signal?: AbortSignal,
) {
  return apiRequest<AdaptiveLearningPath>(adaptivePath(courseId), {
    accessToken,
    cache: "no-store",
    signal,
  });
}

export function getAdaptiveAttemptPath(
  courseId: string,
  attemptId: string,
  accessToken: string,
  signal: AbortSignal,
) {
  return apiRequest<
    | { status: "COMPLETED"; path: AdaptiveLearningPath }
    | { status: "PENDING" | "FAILED" | "UNAVAILABLE" }
  >(`${adaptivePath(courseId)}/attempts/${encodeURIComponent(attemptId)}`, {
    accessToken,
    cache: "no-store",
    signal,
    timeoutMs: 6000,
  });
}
