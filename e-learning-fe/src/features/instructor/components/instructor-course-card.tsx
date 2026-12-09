"use client";

import Link from "next/link";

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
    card: "border-success/35 bg-success/5",
  },
  approved: {
    label: "Approved",
    variant: "success",
    card: "border-success/35 bg-success/5",
  },
  rejected: {
    label: "Rejected",
    variant: "danger",
    card: "border-danger/35 bg-danger/5",
  },
  changes: {
    label: "Changes requested",
    variant: "warning",
    card: "border-warning/45 bg-warning/5",
  },
  inReview: {
    label: "In review",
    variant: "action",
    card: "border-primary/30 bg-primary/5",
  },
  draft: {
    label: "Draft",
    variant: "neutral",
    card: "border-border bg-muted/45",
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
    card: "border-border bg-card",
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
  const deleteReason = getDeleteDisabledReason(course);
  const isSubmitting = submittingCourseId === course.id;

  return (
    <article
      className={`flex h-full min-w-0 flex-col rounded-lg border p-4 shadow-sm ${statusStyle.card}`}
    >
      <div className="flex min-h-8 items-start justify-between gap-2">
        <Badge variant={statusStyle.variant}>{statusStyle.label}</Badge>
        <span className="shrink-0 pt-1 text-sm font-semibold">
          {course.price !== undefined && course.price !== null
            ? `${Number(course.price).toLocaleString("vi-VN")} VND`
            : "Free"}
        </span>
      </div>

      <div className="mt-2 flex min-h-8 flex-wrap gap-2">
        <Badge>{formatLevelLabel(course.level)}</Badge>
        {course.language ? (
          <Badge>{formatCourseLanguage(course.language)}</Badge>
        ) : null}
      </div>

      <h2 className="mt-3 min-h-12 line-clamp-2 text-lg font-semibold leading-6">
        {course.title}
      </h2>
      <div className="mt-2 h-[3.625rem] overflow-hidden rounded-md border border-border bg-card/70 px-2 py-1">
        <p className="line-clamp-2 break-words text-sm leading-6 text-muted-foreground">
          {course.shortDescription}
        </p>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Updated {formatDateTime(course.updatedAt ?? course.createdAt)}
      </p>

      <div className="mt-1 flex h-11 items-center">
        {latestReview ? (
          <button
            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4"
            onClick={() => onViewReview(course)}
            type="button"
          >
            View feedback
          </button>
        ) : null}
      </div>

      <dl className="mt-4 grid gap-1 border-t border-border pt-3 text-sm text-muted-foreground">
        <div className="grid h-10 grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
          <dt>Categories</dt>
          <dd className="line-clamp-2 text-left text-foreground">
            {course.categories?.length
              ? course.categories.map((item) => item.name).join(", ")
              : "-"}
          </dd>
        </div>
        <div className="grid h-10 grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
          <dt>Certificate</dt>
          <dd className="text-left text-foreground">
            {course.certificateEnabled ? "Enabled" : "Disabled"}
          </dd>
        </div>
      </dl>

      <div className="mt-auto pt-3">
        <div className="grid grid-cols-2 gap-2">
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
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {deleteAllowed ? (
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-danger bg-danger px-2 text-center text-sm font-semibold text-danger-foreground transition-colors hover:bg-danger/90"
              onClick={() => onDelete(course)}
              type="button"
            >
              Delete Draft
            </button>
          ) : (
            <button
              className="inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-md border border-border bg-muted px-2 text-center text-sm font-semibold text-muted-foreground"
              disabled
              title={deleteReason}
              type="button"
            >
              Delete Draft
            </button>
          )}

          {canSubmitCourse(course.status) ? (
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-primary px-2 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus disabled:cursor-not-allowed disabled:opacity-60"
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
      className="inline-flex min-h-9 items-center justify-center rounded-md border border-border bg-card px-2 text-center text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
      href={href}
    >
      {children}
    </Link>
  );
}
