"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { formatEnumLabel } from "@/lib/format-enum-label";
import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";

import {
  deleteInstructorAssessment,
  getInstructorAssessments,
  publishInstructorAssessment,
} from "../api/instructor-assessment-api";
import type {
  Assessment,
  PaginatedAssessmentResponse,
} from "../types/instructor-assessment";
import { getErrorMessage } from "../utils/instructor-format";
import { InstructorModal } from "./instructor-modal";

type InstructorAssessmentsContentProps = {
  courseId: string;
};

const filterClass =
  "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-60";

export function InstructorAssessmentsContent({
  courseId,
}: InstructorAssessmentsContentProps) {
  const { accessToken, status } = useAuth();

  const [data, setData] =
    useState<PaginatedAssessmentResponse<Assessment> | null>(null);
  const [quizCount, setQuizCount] = useState(0);
  const [type, setType] = useState("");
  const [assessmentStatus, setAssessmentStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [assessmentToDelete, setAssessmentToDelete] =
    useState<Assessment | null>(null);
  const [assessmentToPublish, setAssessmentToPublish] =
    useState<Assessment | null>(null);
  const [message, setMessage] = useState<{
    text: string;
    variant: "error" | "success";
  } | null>(null);

  const requestVersion = useRef(0);
  const assessments = data?.data ?? [];
  const page = data?.meta.page ?? 1;
  const totalPages = data?.meta.totalPages ?? 0;

  function showError(text: string) {
    setMessage({ text, variant: "error" });
  }

  function showSuccess(text: string) {
    setMessage({ text, variant: "success" });
  }

  async function loadAssessments(options?: {
    page?: number;
    nextStatus?: string;
    nextType?: string;
  }) {
    if (!accessToken) return;
    const version = ++requestVersion.current;

    try {
      const requestParams: Record<string, string | number> = {
        limit: 20,
        page: options?.page ?? page,
      };

      const selectedType = options?.nextType ?? type;
      const selectedStatus = options?.nextStatus ?? assessmentStatus;

      if (selectedType) requestParams.type = selectedType;
      if (selectedStatus) requestParams.status = selectedStatus;

      let result = await getInstructorAssessments(
        courseId,
        requestParams,
        accessToken,
      );
      const lastPage = Math.max(result.meta.totalPages, 1);
      if (
        Number(requestParams.page) > lastPage &&
        version === requestVersion.current
      ) {
        result = await getInstructorAssessments(
          courseId,
          { ...requestParams, page: lastPage },
          accessToken,
        );
      }
      if (version === requestVersion.current) {
        setData(result);
        if (!selectedStatus) setQuizCount(result.meta.total);
        setType(selectedType);
        setAssessmentStatus(selectedStatus);
      }
    } catch (loadError) {
      if (version === requestVersion.current) {
        showError(getErrorMessage(loadError, "Could not load assessments."));
      }
    } finally {
      if (version === requestVersion.current) {
        setLoading(false);
        setFiltering(false);
      }
    }
  }

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- loader manages its own async loading state
    void loadAssessments({ page: 1 });
    return () => {
      requestVersion.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, courseId, status]);

  async function handleTypeChange(value: string) {
    setFiltering(true);
    setMessage(null);
    await loadAssessments({ page: 1, nextType: value });
  }

  async function handleStatusChange(value: string) {
    setFiltering(true);
    setMessage(null);
    await loadAssessments({ page: 1, nextStatus: value });
  }

  function changePage(nextPage: number) {
    setFiltering(true);
    setMessage(null);
    void loadAssessments({ page: nextPage });
  }

  async function confirmDeleteAssessment() {
    if (!assessmentToDelete || !accessToken) return;

    try {
      setDeleting(true);

      await deleteInstructorAssessment(
        courseId,
        assessmentToDelete.id,
        accessToken,
      );

      setAssessmentToDelete(null);
      setQuizCount((count) => Math.max(0, count - 1));
      showSuccess("Assessment deleted successfully.");
      await loadAssessments();
    } catch (deleteError) {
      showError(getErrorMessage(deleteError, "Could not delete assessment."));
    } finally {
      setDeleting(false);
    }
  }

  async function confirmPublishAssessment() {
    if (!assessmentToPublish || !accessToken) return;

    try {
      setPublishing(true);

      await publishInstructorAssessment(
        courseId,
        assessmentToPublish.id,
        accessToken,
      );

      setAssessmentToPublish(null);
      showSuccess("Assessment published successfully.");
      await loadAssessments();
    } catch (publishError) {
      showError(getErrorMessage(publishError, "Could not publish assessment."));
    } finally {
      setPublishing(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end xl:grid-cols-12 xl:gap-6">
        <div className="grid min-w-0 grid-cols-2 gap-3 sm:max-w-lg xl:col-span-8">
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Assessment type
            <select
              className={filterClass}
              disabled={loading || filtering || deleting || publishing}
              onChange={(event) => handleTypeChange(event.target.value)}
              value={type}
            >
              <option value="">All types</option>
              <option value="QUIZ">Quiz</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Status
            <select
              className={filterClass}
              disabled={loading || filtering || deleting || publishing}
              onChange={(event) => handleStatusChange(event.target.value)}
              value={assessmentStatus}
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
        </div>

        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:justify-self-start md:justify-self-end xl:col-span-4 xl:justify-self-start"
          href={`/instructor/courses/${courseId}/assessments/new`}
        >
          <Plus aria-hidden="true" size={16} />
          Create assessment
        </Link>
      </div>

      {message ? (
        <p
          className={`rounded-md px-4 py-3 text-sm leading-6 ${
            message.variant === "success"
              ? "border border-success/30 bg-success/10 text-success"
              : "border border-danger/30 bg-danger/10 text-danger"
          }`}
          role={message.variant === "success" ? "status" : "alert"}
        >
          {message.text}
        </p>
      ) : null}

      <div className="flex flex-wrap items-baseline gap-2 border-b border-border pb-3">
        <h2 className="text-xl font-semibold">Assessments</h2>
        {(loading || filtering || data) && (
          <span className="text-sm text-muted-foreground" aria-hidden="true">·</span>
        )}
        <p className="text-sm text-muted-foreground tabular-nums" role="status">
          {loading ? (
            "Loading assessments…"
          ) : filtering ? (
            "Updating assessments…"
          ) : data ? (
            <>
              {assessmentStatus ? `${data.meta.total} of ${quizCount}` : data.meta.total}
              <span className="sr-only"> {quizCount === 1 ? "assessment" : "assessments"}</span>
            </>
          ) : null}
        </p>
      </div>

      {loading ? null : assessments.length === 0 ? (
        <div className="border-b border-border pb-5">
          <h3 className="text-lg font-semibold">No assessments found</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {type || assessmentStatus
              ? "Choose different filters to see more assessments."
              : "Create a quiz assessment for this course."}
          </p>
        </div>
      ) : (
        <div
          className="min-w-0 divide-y divide-border border-b border-border"
          aria-busy={filtering}
        >
          {assessments.map((assessment) => {
            const isPublished = assessment.status === "PUBLISHED";
            const isQuiz = assessment.type === "QUIZ";

            return (
              <article
                className="grid min-w-0 gap-3 py-4 first:pt-0 xl:grid-cols-12 xl:items-start xl:gap-6"
                key={assessment.id}
              >
                <div className="grid min-w-0 gap-2 [overflow-wrap:anywhere] xl:col-span-8">
                  <h3 className="text-lg leading-snug font-semibold">
                    {assessment.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{formatEnumLabel(assessment.type)}</Badge>
                    <Badge variant={isPublished ? "action" : "neutral"}>
                      {formatEnumLabel(assessment.status || "DRAFT")}
                    </Badge>
                    {!assessment.isActive ? (
                      <Badge variant="neutral">Inactive</Badge>
                    ) : null}
                    {assessment.afterLessonId ? (
                      <Badge variant="neutral">After lesson</Badge>
                    ) : null}
                  </div>

                  {assessment.description ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {assessment.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span>Total points: {assessment.totalPoints ?? 0}</span>
                    <span>
                      Passing:{" "}
                      {assessment.passingScore !== null &&
                      assessment.passingScore !== undefined
                        ? `${assessment.passingScore}%`
                        : "None"}
                    </span>
                    <span>
                      Max attempts: {assessment.maxAttempts ?? "Unlimited"}
                    </span>
                    <span>
                      Time limit:{" "}
                      {assessment.timeLimitMinutes
                        ? `${assessment.timeLimitMinutes} min`
                        : "None"}
                    </span>
                  </div>

                  {/* Difficulty breakdown for quiz assessments with blueprint */}
                  {isQuiz &&
                    ((assessment.easyQuestionCount ?? 0) > 0 ||
                      (assessment.mediumQuestionCount ?? 0) > 0 ||
                      (assessment.hardQuestionCount ?? 0) > 0) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          Blueprint:
                        </span>
                        {(assessment.easyQuestionCount ?? 0) > 0 && (
                          <SkillDifficultyBadge
                            difficulty="EASY"
                            className="text-xs"
                          >
                            Easy: {assessment.easyQuestionCount}
                          </SkillDifficultyBadge>
                        )}
                        {(assessment.mediumQuestionCount ?? 0) > 0 && (
                          <SkillDifficultyBadge
                            difficulty="MEDIUM"
                            className="text-xs"
                          >
                            Medium: {assessment.mediumQuestionCount}
                          </SkillDifficultyBadge>
                        )}
                        {(assessment.hardQuestionCount ?? 0) > 0 && (
                          <SkillDifficultyBadge
                            difficulty="HARD"
                            className="text-xs"
                          >
                            Hard: {assessment.hardQuestionCount}
                          </SkillDifficultyBadge>
                        )}
                        <Badge variant="action" className="text-xs">
                          Total:{" "}
                          {(assessment.easyQuestionCount ?? 0) +
                            (assessment.mediumQuestionCount ?? 0) +
                            (assessment.hardQuestionCount ?? 0)}
                        </Badge>
                      </div>
                    )}
                </div>

                <div className="flex flex-wrap gap-2 xl:col-span-4">
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href={`/instructor/courses/${courseId}/assessments/${assessment.id}/edit`}
                  >
                    Edit
                  </Link>

                  {isQuiz ? (
                    <Link
                      className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      href={`/instructor/courses/${courseId}/assessments/${assessment.id}/questions`}
                    >
                      Questions
                    </Link>
                  ) : null}

                  {!isPublished ? (
                    <button
                      className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary/30 bg-card px-4 text-sm font-semibold text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      onClick={() => setAssessmentToPublish(assessment)}
                      type="button"
                    >
                      Publish
                    </button>
                  ) : null}

                  <button
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger/40 bg-card px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    onClick={() => setAssessmentToDelete(assessment)}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {totalPages > 1 ? (
        <nav
          aria-label="Assessment pages"
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            disabled={page <= 1 || filtering || deleting || publishing}
            onClick={() => changePage(page - 1)}
            className="min-h-11 rounded-full border border-border bg-card px-4 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || filtering || deleting || publishing}
            onClick={() => changePage(page + 1)}
            className="min-h-11 rounded-full border border-border bg-card px-4 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Next
          </button>
        </nav>
      ) : null}
      <InstructorModal
        onClose={() => setAssessmentToPublish(null)}
        open={assessmentToPublish !== null}
        title="Publish assessment?"
      >
        <p>
          Once published, learners may be able to access this assessment based
          on its availability settings. Some content fields may become
          restricted from editing.
        </p>
        {assessmentToPublish ? (
          <div className="mt-4 rounded-md border border-border bg-surface-pearl p-3 text-sm">
            <p className="font-medium text-foreground">
              {assessmentToPublish.title}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Type: {formatEnumLabel(assessmentToPublish.type)} · Points:{" "}
              {assessmentToPublish.totalPoints ?? 0}
            </p>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={publishing}
            onClick={() => setAssessmentToPublish(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={publishing}
            onClick={confirmPublishAssessment}
            type="button"
          >
            {publishing ? "Publishing..." : "Publish"}
          </button>
        </div>
      </InstructorModal>

      <InstructorModal
        onClose={() => setAssessmentToDelete(null)}
        open={assessmentToDelete !== null}
        title="Delete assessment?"
      >
        <p>
          This assessment will be deleted from the course. This action cannot be
          undone.
        </p>
        {assessmentToDelete ? (
          <div className="mt-4 rounded-md border border-border bg-surface-pearl p-3 text-sm">
            <p className="font-medium text-foreground">
              {assessmentToDelete.title}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Status: {formatEnumLabel(assessmentToDelete.status || "DRAFT")} ·
              Type: {formatEnumLabel(assessmentToDelete.type)}
            </p>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={deleting}
            onClick={() => setAssessmentToDelete(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger bg-danger px-5 text-sm font-semibold text-danger-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={deleting}
            onClick={confirmDeleteAssessment}
            type="button"
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </InstructorModal>
    </div>
  );

}
