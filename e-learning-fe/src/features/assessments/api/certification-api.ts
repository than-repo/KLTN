import { apiRequest } from "@/lib/api/client";
import type { FeedbackPublication } from "@/features/courses/types/course-feedback";

export type Certificate = {
  id: string;
  learnerName: string;
  courseTitle: string;
  level: "PASS" | "GOOD" | "EXCELLENT";
  averageScore: number;
  issuedAt: string;
};

export type Certification =
  | { status: "IN_PROGRESS" | "FEEDBACK_REQUIRED"; certificate: null }
  | { status: "ISSUED"; certificate: Certificate };

function coursePath(courseId: string) {
  return `/learner/course/${encodeURIComponent(courseId)}`;
}

export function getCertification(
  accessToken: string,
  courseId: string,
  options: { recheck: boolean; signal: AbortSignal },
) {
  return apiRequest<Certification>(`${coursePath(courseId)}/certificate`, {
    accessToken,
    method: options.recheck ? "POST" : "GET",
    signal: options.signal,
  });
}

export function submitCertificateFeedback(
  accessToken: string,
  courseId: string,
  body: { rating: number; comment?: string; publication?: FeedbackPublication },
) {
  return apiRequest<Certification>(`${coursePath(courseId)}/feedback`, {
    accessToken,
    method: "PUT",
    body,
  });
}
