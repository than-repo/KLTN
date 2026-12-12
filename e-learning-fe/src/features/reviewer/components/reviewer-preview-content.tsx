"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { CourseImage } from "@/features/courses/components/course-image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { ReviewerCurriculum } from "./reviewer-curriculum";

import {
  formatCourseLanguage,
  formatCourseLevel,
} from "@/features/courses/utils/course-data";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api/client";

import { getReviewerReviewWorkspace } from "../api/reviewer-api";
import type {
  ReviewerCourseReviewWorkspace,
  ReviewerFileMedia,
} from "../types/reviewer";

type PreviewLesson = {
  id: string;
  title: string;
  description?: string | null;
  lessonIndex?: number;
  files?: ReviewerFileMedia[];
};

type PreviewSection = {
  id: string;
  title: string;
  description?: string | null;
  isActive?: boolean;
  lessons: PreviewLesson[];
};

type PreviewCourse = {
  id: string;
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  thumbnailUrl?: string | null;
  level?: string | null;
  language?: string | null;
  certificateEnabled: boolean;
  sections: PreviewSection[];
};

type RawSection = Record<string, unknown>;
type RawLesson = Record<string, unknown>;

function normalizeReviewerWorkspace(
  payload: ReviewerCourseReviewWorkspace | null,
): PreviewCourse | null {
  if (!payload) return null;

  const rawCourse = payload.course ?? payload;

  const rawSections = rawCourse.sections ?? [];

  return {
    id: rawCourse.id ?? "",
    title: rawCourse.title ?? "Untitled course",
    shortDescription: rawCourse.shortDescription ?? null,
    description: rawCourse.description ?? null,
    thumbnailUrl: rawCourse.thumbnailUrl ?? null,
    level: rawCourse.level ?? null,
    language: rawCourse.language ?? null,
    certificateEnabled: Boolean(rawCourse.certificateEnabled),
    sections: rawSections.map((section: RawSection) => {
      const rawLessons = section.lessons ?? [];

      return {
        id: String(section.id ?? ""),
        title: String(section.title ?? ""),
        description: section.description as string | null | undefined,
        isActive:
          typeof section.isActive === "boolean" ? section.isActive : undefined,
        lessons: (rawLessons as RawLesson[]).map((lesson: RawLesson) => ({
          id: String(lesson.id ?? ""),
          title: String(lesson.title ?? ""),
          description: lesson.description as string | null | undefined,
          lessonIndex:
            typeof lesson.lessonIndex === "number"
              ? lesson.lessonIndex
              : undefined,
          files: Array.isArray(lesson.files)
            ? (lesson.files as ReviewerFileMedia[])
            : undefined,
        })),
      };
    }),
  };
}

export function ReviewerPreviewContent() {
  const params = useParams();
  const { accessToken, status } = useAuth();
  const reviewId = String(params.reviewId ?? "");

  const [course, setCourse] = useState<PreviewCourse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPreview = useCallback(() => {
    if (!reviewId || reviewId === "undefined") {
      setError("Invalid review task id.");
      return;
    }
    if (status !== "authenticated" || !accessToken) return;

    setError(null);
    getReviewerReviewWorkspace(reviewId, accessToken)
      .then((data) => {
        setCourse(
          normalizeReviewerWorkspace(
            data as unknown as ReviewerCourseReviewWorkspace,
          ),
        );
      })
      .catch((err) => {
        const apiError = err as ApiError;
        setError(apiError.message || "Failed to load course preview.");
      });
  }, [reviewId, accessToken, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch must update local state on mount
    loadPreview();
  }, [loadPreview]);

  const detailsHref = `/reviewer/courses/${reviewId}`;

  if (error) {
    return (
      <div
        className="grid justify-items-start gap-3 rounded-xl border border-border bg-card p-4"
        role="alert"
      >
        <h2 className="text-lg font-semibold">Unable to load course preview</h2>
        <p className="text-sm text-muted-foreground">{error}</p>
        <ButtonLink href={detailsHref} variant="secondary">
          Back to review
        </ButtonLink>
      </div>
    );
  }

  if (status !== "authenticated" || !course) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading course preview…
      </p>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div>
        <ButtonLink href={detailsHref} variant="secondary">
          Back to review
        </ButtonLink>
      </div>
      <article className="grid min-w-0 gap-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">
              {course.title}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge>{formatCourseLevel(course.level)}</Badge>
              <Badge>{formatCourseLanguage(course.language)}</Badge>
              <Badge>
                {course.certificateEnabled
                  ? "Certificate enabled"
                  : "Certificate disabled"}
              </Badge>
            </div>
          </div>
          <div className="min-w-0 overflow-hidden rounded-lg">
            <CourseImage
              course={{
                title: course.title || "Untitled course",
                shortDescription: course.shortDescription ?? "",
                thumbnailUrl: course.thumbnailUrl,
              }}
              uploadedOnly
            />
          </div>
        </div>
        {course.shortDescription ? (
          <p className="leading-6 text-muted-foreground [overflow-wrap:anywhere]">
            {course.shortDescription}
          </p>
        ) : null}
        {course.description ? (
          <div className="grid gap-1">
            <h3 className="font-semibold">About this course</h3>
            <p className="whitespace-pre-wrap text-sm leading-6 text-foreground [overflow-wrap:anywhere]">
              {course.description}
            </p>
          </div>
        ) : null}
        <ReviewerCurriculum sections={course.sections} />
        <div className="flex justify-end">
          <ButtonLink href={detailsHref}>Go to decision</ButtonLink>
        </div>
      </article>
    </div>
  );
}
