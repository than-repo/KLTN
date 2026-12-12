"use client";

import Link from "next/link";
import { CourseImage } from "@/features/courses/components/course-image";
import { useState } from "react";

import {
  formatCourseLanguage,
  formatCourseLevel,
} from "@/features/courses/utils/course-data";
import { formatEnumLabel } from "@/lib/format-enum-label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api/client";

import { claimReviewerCourse } from "../api/reviewer-api";
import type { ReviewerCourseSummary } from "../types/reviewer";

import { primaryReviewButton } from "./reviewer-list-controls";

type ReviewerCourseCardProps = {
  course: ReviewerCourseSummary;
  onUnavailable: (courseId: string) => void;
};

export function ReviewerCourseCard({
  course,
  onUnavailable,
}: ReviewerCourseCardProps) {
  const { accessToken } = useAuth();
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClaim() {
    if (!course.id || !accessToken || claiming) return;
    setClaiming(true);
    setError(null);
    try {
      await claimReviewerCourse(course.id, accessToken);
      onUnavailable(course.id);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.statusCode === 409 &&
        err.message === "COURSE_ALREADY_CLAIMED_FOR_REVIEW"
      ) {
        onUnavailable(course.id);
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to claim course.");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <article className="card grid min-w-0 items-start gap-3 py-4 sm:grid-cols-[minmax(8rem,23%)_minmax(0,1fr)] sm:gap-6">
      <div className="overflow-hidden rounded-lg">
        <CourseImage
          course={{
            title: course.title || "Untitled course",
            shortDescription: course.shortDescription ?? "",
            thumbnailUrl: course.thumbnailUrl,
          }}
          uploadedOnly
        />
      </div>
      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">
              {course.slug ? (
                <Link
                  href={`/courses/${course.slug}`}
                  className="hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {course.title || "Untitled course"}
                </Link>
              ) : (
                course.title || "Untitled course"
              )}
            </h3>
            {course.status && (
              <Badge variant="neutral">{formatEnumLabel(course.status)}</Badge>
            )}
          </div>

          {course.shortDescription && (
            <p className="mb-3 line-clamp-2 text-sm text-muted-foreground">
              {course.shortDescription}
            </p>
          )}

          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {course.level && (
              <span>Level: {formatCourseLevel(course.level)}</span>
            )}
            {course.language && (
              <span>Language: {formatCourseLanguage(course.language)}</span>
            )}
            {course.price !== null && course.price !== undefined && (
              <span>
                Price:
                {new Intl.NumberFormat("vi-VN", {
                  style: "currency",
                  currency: "VND",
                }).format(course.price)}
              </span>
            )}
            <span>
              Categories:{" "}
              {(course.categories ?? []).map((c) => c.name).join(", ") ||
                "None"}
            </span>
            <span>
              Instructors:{" "}
              {(course.instructors ?? []).map((i) => i.fullName).join(", ") ||
                "None"}
            </span>
          </div>
        </div>
        <div className="grid gap-2 sm:justify-items-start lg:justify-items-end">
          <button
            type="button"
            disabled={claiming}
            onClick={handleClaim}
            className={primaryReviewButton}
          >
            {claiming ? "Claiming..." : "Claim course"}
          </button>

          {error && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
