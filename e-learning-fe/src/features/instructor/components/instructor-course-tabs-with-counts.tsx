"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { InstructorCourseTabs } from "./instructor-course-tabs";
import { getInstructorCourseSkills } from "../api/instructor-skill-api";
import { getInstructorAssessments } from "../api/instructor-assessment-api";

interface InstructorCourseTabsWithCountsProps {
  courseId: string;
  currentTab: "curriculum" | "skills" | "settings" | "assessments" | "preview";
}

async function getInstructorCourseAssessments(
  courseId: string,
  accessToken: string,
) {
  const response = await getInstructorAssessments(
    courseId,
    { limit: 100, page: 1 },
    accessToken,
  );
  return response.data ?? [];
}

export function InstructorCourseTabsWithCounts({
  courseId,
  currentTab,
}: InstructorCourseTabsWithCountsProps) {
  const { accessToken, status } = useAuth();
  const [counts, setCounts] = useState<{
    courseId: string;
    accessToken: string;
    skills: number;
    assessments: number;
  } | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return;

    let active = true;
    const token = accessToken;
    Promise.all([
      getInstructorCourseSkills(courseId, token),
      getInstructorCourseAssessments(courseId, token),
    ])
      .then(([skills, assessments]) => {
        if (active) {
          setCounts({
            courseId,
            accessToken: token,
            skills: skills.length,
            assessments: assessments.length,
          });
        }
      })
      .catch(() => {
        if (active)
          setCounts({
            courseId,
            accessToken: token,
            skills: 0,
            assessments: 0,
          });
      });

    return () => {
      active = false;
    };
  }, [courseId, accessToken, status]);

  const currentCounts =
    status === "authenticated" &&
    counts?.courseId === courseId &&
    counts.accessToken === accessToken
      ? counts
      : null;

  return (
    <InstructorCourseTabs
      courseId={courseId}
      currentTab={currentTab}
      skillsCount={currentCounts?.skills}
      assessmentsCount={currentCounts?.assessments}
    />
  );
}
