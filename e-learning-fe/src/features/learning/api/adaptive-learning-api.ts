import { apiRequest } from "@/lib/api/client";
import type { AdaptiveLearningPath } from "../types/learning-course";

export type CourseStreak = {
  activityDate: string;
  currentDays: number;
  longestDays: number;
  todaySeconds: number;
  targetSeconds: number;
  lastQualifiedDate: string | null;
  timeZone: string;
};

export type StudyHeartbeat = {
  activityDate: string;
  cursor: string;
  todaySeconds: number;
  goalReached: boolean;
};

function adaptivePath(courseId: string) {
  return `/learner/course/${encodeURIComponent(courseId)}/adaptive-learning`;
}

export function getCourseStreak(
  courseId: string,
  accessToken: string,
  signal: AbortSignal,
) {
  return apiRequest<CourseStreak>(`${adaptivePath(courseId)}/streak`, {
    accessToken,
    cache: "no-store",
    signal,
  });
}

export function recordStudyHeartbeat(
  courseId: string,
  lessonId: string,
  accessToken: string,
  cursor: string | undefined,
  keepalive: boolean,
) {
  return apiRequest<StudyHeartbeat>(
    `${adaptivePath(courseId)}/streak/heartbeat`,
    {
      accessToken,
      method: "POST",
      body: { lessonId, cursor },
      keepalive,
      timeoutMs: 6000,
    },
  );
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
