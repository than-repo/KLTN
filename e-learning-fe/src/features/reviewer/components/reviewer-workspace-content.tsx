"use client";

import { ArrowLeft, Eye } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import {
  formatCourseLanguage,
  formatCourseLevel,
} from "@/features/courses/utils/course-data";
import { formatEnumLabel } from "@/lib/format-enum-label";
import { CourseImage } from "@/features/courses/components/course-image";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api/client";

import {
  getReviewerReviewWorkspace,
  submitReviewerDecision,
} from "../api/reviewer-api";
import type {
  ReviewDecisionStatus,
  ReviewerCourseReviewWorkspace,
} from "../types/reviewer";
import {
  formatReviewerDateTime,
  getReviewerDecisionDescription,
  getReviewerDecisionLabel,
  getReviewerStatusStyle,
} from "../utils/reviewer-format";
import { ReviewerDecisionModal } from "./reviewer-decision-modal";

import { ReviewerCurriculum } from "./reviewer-curriculum";
import { reviewerTasksHref } from "../utils/reviewer-nav";
import {
  primaryReviewButton,
  secondaryReviewButton,
} from "./reviewer-list-controls";

const reviewDecisions: ReviewDecisionStatus[] = [
  "APPROVED",
  "CHANGES_REQUESTED",
  "REJECTED",
];

export function ReviewerWorkspaceContent() {
  const params = useParams<{ reviewId: string }>();
  const router = useRouter();
  const { accessToken, status } = useAuth();
  const reviewId = params.reviewId ?? "";

  const [workspace, setWorkspace] =
    useState<ReviewerCourseReviewWorkspace | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedDecision, setSelectedDecision] =
    useState<ReviewDecisionStatus>("APPROVED");
  const [reviewNote, setReviewNote] = useState("");
  const noteInput = useRef<HTMLTextAreaElement>(null);
  const noteRequired = selectedDecision !== "APPROVED";
  const [noteError, setNoteError] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function openConfirmation() {
    if (noteRequired && !reviewNote.trim()) {
      setNoteError(true);
      noteInput.current?.focus();
      return;
    }

    setSubmitError(null);
    setConfirmOpen(true);
  }

  const loadWorkspace = useCallback(async () => {
    if (!reviewId || reviewId === "undefined") {
      setError("Invalid review task id.");
      return;
    }
    if (status !== "authenticated" || !accessToken) return;

    setError(null);
    try {
      const data = await getReviewerReviewWorkspace(reviewId, accessToken);
      setWorkspace(data as unknown as ReviewerCourseReviewWorkspace);
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message || "Failed to load review workspace.");
    }
  }, [reviewId, accessToken, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch must update local state on mount
    loadWorkspace();
  }, [loadWorkspace]);
  if (status !== "authenticated") {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Loading review…
      </p>
    );
  }

  if (error) {
    return (
      <div role="alert">
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-lg font-semibold">
            Unable to load review workspace
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <div className="mt-3 flex">
            <button
              type="button"
              onClick={() => router.push(reviewerTasksHref)}
              className={secondaryReviewButton}
            >
              Back to My Review Tasks
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Loading review…
      </p>
    );
  }

  const course = workspace.course;
  const statusClass = getReviewerStatusStyle(workspace.reviewStatus);
  const sections = course.sections ?? [];

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:min-h-9"
          href={reviewerTasksHref}
        >
          <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
          Back to tasks
        </Link>
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:min-h-9"
          href={`/reviewer/courses/${reviewId}/preview`}
        >
          <Eye aria-hidden="true" className="size-4 shrink-0" />
          Preview course
        </Link>
      </div>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <article className="grid min-w-0 gap-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="grid min-w-0 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)]">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold [overflow-wrap:anywhere]">
                {course.title || "Untitled course"}
              </h2>
              <span
                className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusClass}`}
              >
                {formatEnumLabel(workspace.reviewStatus || "PENDING")}
              </span>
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
            <p className="text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">
              {course.shortDescription}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            <span>Level: {formatCourseLevel(course.level)}</span>
            <span>Language: {formatCourseLanguage(course.language)}</span>
            <span>
              Price:{" "}
              {course.price != null
                ? new Intl.NumberFormat("vi-VN", {
                    style: "currency",
                    currency: "VND",
                  }).format(course.price)
                : "-"}
            </span>
            <span>
              Categories:{" "}
              {course.categories.map((c) => c.name).join(", ") || "None"}
            </span>
            <span>
              Instructors:{" "}
              {course.instructors.map((i) => i.fullName).join(", ") || "None"}
            </span>
            <span>
              Submitted at: {formatReviewerDateTime(workspace.submittedAt)}
            </span>
            {workspace.reviewedAt && (
              <span>
                Reviewed at: {formatReviewerDateTime(workspace.reviewedAt)}
              </span>
            )}
          </div>

          <ReviewerCurriculum sections={sections} />
        </article>
        <section
          aria-labelledby="review-decision-heading"
          className="grid min-w-0 gap-4 rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <h2 className="text-xl font-semibold" id="review-decision-heading">
            Review decision
          </h2>
          <fieldset aria-labelledby="review-decision-heading">
            <div className="grid gap-2">
              {reviewDecisions.map((decision) => (
                <label
                  key={decision}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-4 py-3 transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                >
                  <input
                    type="radio"
                    name="review-decision"
                    value={decision}
                    checked={selectedDecision === decision}
                    onChange={() => {
                      setSelectedDecision(decision);
                      setNoteError(false);
                    }}
                    aria-labelledby={`review-decision-${decision}-label`}
                    aria-describedby={`review-decision-${decision}-description`}
                    className="mt-1 size-4 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span
                      id={`review-decision-${decision}-label`}
                      className="block text-sm font-semibold text-foreground"
                    >
                      {getReviewerDecisionLabel(decision)}
                    </span>
                    <span
                      id={`review-decision-${decision}-description`}
                      className="mt-1 block text-sm leading-5 text-foreground/75"
                    >
                      {getReviewerDecisionDescription(decision)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="min-w-0">
            <label
              htmlFor="review-note"
              className="mb-2 block text-sm font-medium"
            >
              Review note {noteRequired ? "(required)" : "(optional)"}
            </label>
            <textarea
              id="review-note"
              ref={noteInput}
              required={noteRequired}
              maxLength={10000}
              aria-invalid={noteRequired && noteError}
              aria-describedby={
                noteRequired && noteError ? "review-note-error" : undefined
              }
              value={reviewNote}
              onChange={(e) => {
                setReviewNote(e.target.value);
                setNoteError(false);
              }}
              placeholder="Enter your review note..."
              rows={5}
              className="w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring"
            />
            {noteRequired && noteError && (
              <p
                id="review-note-error"
                role="alert"
                className="mt-2 text-sm text-muted-foreground"
              >
                Enter a review note before continuing.
              </p>
            )}
          </div>
          <div className="flex justify-end">
            <button
              className={primaryReviewButton}
              disabled={submitting}
              onClick={openConfirmation}
              type="button"
            >
              Continue to confirmation
            </button>
          </div>
        </section>
      </div>

      <ReviewerDecisionModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        decision={selectedDecision}
        note={reviewNote}
        submitting={submitting}
        error={submitError}
        onConfirm={async () => {
          if (!reviewId || !accessToken || submitting) return;
          const trimmedNote = reviewNote.trim();
          setSubmitError(null);
          setSubmitting(true);
          try {
            await submitReviewerDecision(
              reviewId,
              {
                status: selectedDecision,
                reviewNote: trimmedNote || undefined,
              },
              accessToken,
            );
            router.push(reviewerTasksHref);
          } catch (err) {
            setSubmitError(
              err instanceof Error
                ? err.message
                : "Failed to submit review decision.",
            );
            setSubmitting(false);
          }
        }}
      />
    </div>
  );
}
