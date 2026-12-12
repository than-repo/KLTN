"use client";

import Link from "next/link";
import { CourseImage } from "@/features/courses/components/course-image";

import {
  formatCourseLanguage,
  formatCourseLevel,
} from "@/features/courses/utils/course-data";
import { formatEnumLabel } from "@/lib/format-enum-label";
import { ButtonLink } from "@/components/ui/button-link";

import type { ReviewerCourseTask } from "../types/reviewer";
import {
  formatReviewerDateTime,
  getReviewerStatusStyle,
} from "../utils/reviewer-format";

type ReviewerTaskCardProps = {
  task: ReviewerCourseTask;
};

export function ReviewerTaskCard({ task }: ReviewerTaskCardProps) {
  const course = task.course;
  const statusClass = getReviewerStatusStyle(task.reviewStatus);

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
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClass}`}
            >
              {formatEnumLabel(task.reviewStatus || "PENDING")}
            </span>
          </div>

          {course.shortDescription && (
            <p className="mb-3 line-clamp-2 text-sm text-muted-foreground">
              {course.shortDescription}
            </p>
          )}

          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            <span>Level: {formatCourseLevel(course.level)}</span>
            <span>Language: {formatCourseLanguage(course.language)}</span>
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
            <span>
              Submitted at: {formatReviewerDateTime(task.submittedAt)}
            </span>
            {task.reviewedAt && (
              <span>
                Reviewed at: {formatReviewerDateTime(task.reviewedAt)}
              </span>
            )}
          </div>
        </div>
        <div className="grid gap-2 sm:justify-items-start lg:justify-items-end">
          <ButtonLink href={`/reviewer/courses/${task.reviewId}`}>
            Open review
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
