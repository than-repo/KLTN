"use client";

import { useEffect, useState } from "react";

import { getLearnerCourseAssessments } from "@/features/assessments/api/assessment-api";
import type { LearnerCourseAssessmentItem } from "@/features/assessments/types/assessment";

import { getLearningSyllabus } from "../api/learning-course-api";
import type {
  AdaptiveLearningPath,
  AdaptivePathAssessment,
  LearningSyllabus,
} from "../types/learning-course";
import { getAssessmentLessonId } from "../utils/learning-course";

export type FullSyllabusData = Pick<
  AdaptiveLearningPath,
  "sections" | "courseAssessments"
>;

function buildFullSyllabus(
  syllabus: LearningSyllabus,
  assessments: LearnerCourseAssessmentItem[],
): FullSyllabusData {
  const lessonIds = new Set(
    syllabus.sections.flatMap(({ lessons }) => lessons.map(({ id }) => id)),
  );
  const assessmentsByLesson = new Map<string, AdaptivePathAssessment[]>();
  const courseAssessments: AdaptivePathAssessment[] = [];

  for (const item of assessments) {
    const assessment = {
      id: item.id,
      title: item.title,
      isCertificateQuiz: Boolean(item.isCertificateQuiz),
    };
    const lessonId = getAssessmentLessonId(item);
    if (lessonId && lessonIds.has(lessonId)) {
      const attached = assessmentsByLesson.get(lessonId);
      if (attached) attached.push(assessment);
      else assessmentsByLesson.set(lessonId, [assessment]);
    } else {
      courseAssessments.push(assessment);
    }
  }

  const sections = syllabus.sections.map((section, sectionIndex) => ({
    ...section,
    sectionIndex,
    lessons: section.lessons.map((lesson, lessonIndex) => ({
      ...lesson,
      lessonIndex,
      assessments: assessmentsByLesson.get(lesson.id) ?? [],
      reasons: [],
      relatedLessons: [],
    })),
  }));
  return { sections, courseAssessments };
}

export function useLearningSyllabus(
  courseId: string,
  accessToken: string,
  requested: boolean,
) {
  const [result, setResult] = useState<FullSyllabusData | null>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.all([
      getLearningSyllabus(courseId, accessToken, signal),
      getLearnerCourseAssessments(accessToken, courseId, signal),
    ]).then(
      ([syllabus, { assessments }]) => {
        if (!signal.aborted)
          setResult(buildFullSyllabus(syllabus, assessments));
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
