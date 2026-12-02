"use client";
import { useMemo } from "react";
import { getLearnerCourseAssessments } from "../api/assessment-api";
import type { LearnerCourseAssessmentItem } from "../types/assessment";
import { useAssessmentResource } from "./use-assessment-resource";

const noAssessments: LearnerCourseAssessmentItem[] = [];
type UseLearnerCourseAssessmentsArgs = {
  accessToken?: string | null;
  courseId?: string | null;
  enabled?: boolean;
};
export function useLearnerCourseAssessments({
  accessToken,
  courseId,
  enabled = true,
}: UseLearnerCourseAssessmentsArgs) {
  const request = useMemo(() => {
    if (!enabled || !accessToken || !courseId) return null;
    return () => getLearnerCourseAssessments(accessToken, courseId);
  }, [accessToken, courseId, enabled]);
  const result = useAssessmentResource(
    request,
    "Unable to load course assessments.",
  );

  return {
    ...result,
    assessments: result.data?.assessments ?? noAssessments,
    canFetch: request !== null,
  };
}
