"use client";

import { useMemo } from "react";

import { getAttemptResult } from "../api/assessment-api";

import { useAssessmentResource } from "./use-assessment-resource";

type UseAttemptResultArgs = {
  accessToken?: string | null;
  courseId?: string | null;
  assessmentId?: string | null;
  attemptId?: string | null;
  enabled?: boolean;
};

export function useAttemptResult({
  accessToken,
  courseId,
  assessmentId,
  attemptId,
  enabled = true,
}: UseAttemptResultArgs) {
  const request = useMemo(() => {
    if (!enabled || !accessToken || !courseId || !assessmentId || !attemptId) {
      return null;
    }

    return () =>
      getAttemptResult(accessToken, courseId, assessmentId, attemptId);
  }, [accessToken, assessmentId, attemptId, courseId, enabled]);
  const {
    data: result,
    error,
    isLoading,
    refetch,
  } = useAssessmentResource(request, "Unable to load attempt result.");

  return {
    canFetch: request !== null,
    error,
    isLoading,
    refetch,
    result,
  };
}
