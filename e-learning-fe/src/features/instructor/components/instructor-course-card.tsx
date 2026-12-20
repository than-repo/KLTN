"use client";

import Link from "next/link";

import { CourseImage } from "@/features/courses/components/course-image";
import { formatCourseLanguage } from "@/features/courses/utils/course-data";
import { Badge } from "@/components/ui/badge";

import type {
  InstructorCourse,
  InstructorCourseLatestReview,
} from "../types/instructor-course";
import {
  canDeleteCourse,
  canSubmitCourse,
  formatCourseStatusLabel,
  formatLevelLabel,
  getDeleteDisabledReason,
  normalizeCourseStatus,
} from "../utils/course-status";
import { formatDateTime } from "../utils/instructor-format";

const cardStatusStyles = {
  published: {
    label: "Published",
    variant: "success",
  },
  approved: {
    label: "Approved",
    variant: "success",
  },
  rejected: {
    label: "Rejected",
    variant: "danger",
  },
  changes: {
    label: "Changes requested",
    variant: "warning",
  },
  inReview: {
    label: "In review",
    variant: "action",
  },
  draft: {
    label: "Draft",
    variant: "neutral",
  },
} as const;

function getCardStatus(
  course: InstructorCourse,
  review?: InstructorCourseLatestReview,
) {
  const status = normalizeCourseStatus(course.status);

  switch (status) {
    case "PUBLISHED":
      return cardStatusStyles.published;
    case "APPROVED":
      return cardStatusStyles.approved;
    case "ARCHIVED":
      if (normalizeCourseStatus(review?.reviewStatus) === "REJECTED") {
        return cardStatusStyles.rejected;
      }
      break;
    case "REJECTED":
      return cardStatusStyles.rejected;
    case "CHANGES_REQUESTED":
      return cardStatusStyles.changes;
    case "IN_REVIEW":
    case "PENDING_REVIEW":
      return cardStatusStyles.inReview;
    case "DRAFT":
      return cardStatusStyles.draft;
  }

  return {
    label: formatCourseStatusLabel(status),
    variant: "neutral" as const,
  };
}

type InstructorCourseCardProps = {
  course: InstructorCourse;
  latestReview?: InstructorCourseLatestReview;
  onDelete: (course: InstructorCourse) => void;
  onSubmitForReview: (course: InstructorCourse) => void;
  onViewReview: (course: InstructorCourse) => void;
  submittingCourseId: string | null;
};

export function InstructorCourseCard({
  course,
  latestReview,
  onDelete,
  onSubmitForReview,
  onViewReview,
  submittingCourseId,
}: InstructorCourseCardProps) {
  const statusStyle = getCardStatus(course, latestReview);
  const deleteAllowed = canDeleteCourse(course);
  const submitAllowed = canSubmitCourse(course.status);
  const deleteReason = getDeleteDisabledReason(course);
  const isSubmitting = submittingCourseId === course.id;

  return (
    <article className="card grid min-w-0 gap-4 border-b border-border py-4 sm:grid-cols-[minmax(9rem,23%)_minmax(0,1fr)] sm:items-start sm:gap-6">
      <div className="overflow-hidden rounded-lg">
        <CourseImage
          course={{
            title: course.title,
            shortDescription: course.shortDescription,
            thumbnailUrl: course.thumbnailUrl,
          }}
          uploadedOnly
        />
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,36%)] lg:gap-6">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">
            {course.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-base leading-snug text-muted-foreground [overflow-wrap:anywhere]">
            {course.shortDescription}
          </p>
          <ul
            className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
            aria-label="Course details"
          >
            <li>
              <Badge variant={statusStyle.variant}>{statusStyle.label}</Badge>
            </li>
            <li>{formatLevelLabel(course.level)}</li>
            {course.language ? (
              <li>{formatCourseLanguage(course.language)}</li>
            ) : null}
            <li className="font-semibold tabular-nums text-foreground">
              {course.price !== undefined && course.price !== null
                ? `${Number(course.price).toLocaleString("vi-VN")} VND`
                : "Free"}
            </li>
          </ul>
          <dl className="mt-2 grid gap-1 text-sm [overflow-wrap:anywhere]">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">Categories</dt>
              <dd>
                {course.categories?.length
                  ? course.categories.map((item) => item.name).join(", ")
                  : "—"}
              </dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">Certificate</dt>
              <dd>{course.certificateEnabled ? "Enabled" : "Disabled"}</dd>
            </div>
          </dl>
          <p className="mt-2 text-sm text-muted-foreground">
            Updated {formatDateTime(course.updatedAt ?? course.createdAt)}
          </p>
          {latestReview ? (
            <button
              className="inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => onViewReview(course)}
              type="button"
            >
              View feedback
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 items-start gap-2 self-start">
          <CardAction href={`/instructor/courses/${course.id}/edit`}>
            Edit
          </CardAction>
          <CardAction href={`/instructor/courses/${course.id}/curriculum`}>
            Curriculum
          </CardAction>
          <CardAction href={`/instructor/courses/${course.id}/assessments`}>
            Assessments
          </CardAction>
          <CardAction href={`/instructor/courses/${course.id}/preview`}>
            Preview
          </CardAction>
          {normalizeCourseStatus(course.status) === "PUBLISHED" && (
            <div className="col-span-2 grid">
              <CardAction href={`/instructor/students?courseId=${course.id}`}>View Students</CardAction>
            </div>
          )}
          {deleteAllowed ? (
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger/40 px-2 text-center text-sm font-semibold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => onDelete(course)}
              type="button"
            >
              Delete Draft
            </button>
          ) : (
            <button
              className={`inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-full border border-border bg-muted px-2 text-center text-sm font-semibold text-muted-foreground ${submitAllowed ? "" : "col-span-2"}`}
              disabled
              title={deleteReason}
              type="button"
            >
              Delete Draft
            </button>
          )}

          {submitAllowed ? (
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-2 py-1 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting}
              onClick={() => onSubmitForReview(course)}
              type="button"
            >
              {isSubmitting ? "Submitting..." : "Submit for Review"}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function CardAction({ children, href }: { children: string; href: string }) {
  return (
    <Link
      className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-2 text-center text-sm font-semibold text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href={href}
    >
      {children}
    </Link>
  );
}
