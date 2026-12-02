"use client";

import { useMemo, useState } from "react";

import { createOrResumeAttempt, getAttemptResult } from "../api/assessment-api";

import type { CreateAttemptResponse } from "../types/assessment";
import { useAssessmentResource } from "./use-assessment-resource";

type UseAttemptResultArgs = {
  accessToken?: string | null;
  courseId?: string | null;
  assessmentId?: string | null;
  attemptId?: string | null;
  enabled?: boolean;
};

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function useAttemptResult({
  accessToken,
  courseId,
  assessmentId,
  attemptId,
  enabled = true,
}: UseAttemptResultArgs) {
  const [retakeFailure, setRetakeFailure] = useState<{
    request: (() => Promise<unknown>) | null;
    message: string;
  } | null>(null);
  const [isRetaking, setIsRetaking] = useState(false);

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

  async function retake(): Promise<CreateAttemptResponse> {
    if (!accessToken || !courseId || !assessmentId) {
      throw new Error("Missing assessment context.");
    }

    setIsRetaking(true);
    setRetakeFailure(null);

    try {
      return await createOrResumeAttempt(accessToken, courseId, assessmentId);
    } catch (error) {
      const message = getErrorMessage(error, "Unable to start a new attempt.");
      setRetakeFailure({ request, message });
      throw new Error(message);
    } finally {
      setIsRetaking(false);
    }
  }

  function reload() {
    setRetakeFailure(null);
    return refetch();
  }

  return {
    canFetch: request !== null,
    error:
      request && retakeFailure?.request === request
        ? retakeFailure.message
        : error,
    isLoading,
    isRetaking,
    refetch: reload,
    result,
    retake,
  };
}
