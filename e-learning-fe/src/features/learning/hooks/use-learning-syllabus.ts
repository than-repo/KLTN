"use client";

import { useEffect, useState } from "react";

import { getLearnerCourseAssessments } from "@/features/assessments/api/assessment-api";
import type { LearnerCourseAssessmentItem } from "@/features/assessments/types/assessment";

import { getLearningSyllabus } from "../api/learning-course-api";
import type { LearningSyllabus } from "../types/learning-course";

type SyllabusData = LearningSyllabus & {
  assessments: LearnerCourseAssessmentItem[];
};

export function useLearningSyllabus(
  courseId: string,
  accessToken: string,
  requested: boolean,
) {
  const [result, setResult] = useState<SyllabusData | null>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.all([
      getLearningSyllabus(courseId, accessToken, signal),
      getLearnerCourseAssessments(accessToken, courseId, signal),
    ]).then(
      ([{ sections }, { assessments }]) => {
        if (!signal.aborted) setResult({ sections, assessments });
      },
      () => {
        if (!signal.aborted) setResult(null);
      },
    );

    return () => controller.abort();
  }, [accessToken, attempt, courseId, requested]);

  function retry() {
    setResult(undefined);
    setAttempt((value) => value + 1);
  }

  return { result, retry };
}
