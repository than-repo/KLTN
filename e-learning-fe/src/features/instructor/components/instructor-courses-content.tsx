"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { formatEnumLabel } from "@/lib/format-enum-label";
import { useAuth } from "@/features/auth/hooks/use-auth";
import styles from "@/features/courses/components/catalog.module.css";
import { ApiError } from "@/lib/api/client";

import {
  deleteInstructorDraftCourse,
  getInstructorCourseLatestReview,
  getInstructorCourses,
  submitInstructorCourseForReview,
} from "../api/instructor-course-api";
import type {
  InstructorCourse,
  InstructorCourseLatestReview,
} from "../types/instructor-course";
import {
  canSubmitCourse,
  formatCourseStatusLabel,
  getSubmitLockedMessage,
} from "../utils/course-status";
import { getErrorMessage } from "../utils/instructor-format";
import { InstructorCourseCard } from "./instructor-course-card";
import { InstructorModal } from "./instructor-modal";

const COURSES_PAGE_SIZE = 8;
const filterControl =
  "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";
const outlineButton =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";

const statusOptions = [
  { label: "All statuses", value: "" },
  { label: "Draft", value: "DRAFT" },
  { label: "In review", value: "IN_REVIEW" },
  { label: "Published", value: "PUBLISHED" },
  { label: "Changes requested", value: "CHANGES_REQUESTED" },
  { label: "Archived", value: "ARCHIVED" },
];

const sortOptions = [
  { label: "Newest first", value: "createdAt:desc" },
  { label: "Oldest first", value: "createdAt:asc" },
  { label: "Title A-Z", value: "title:asc" },
  { label: "Title Z-A", value: "title:desc" },
  { label: "Last updated", value: "updatedAt:desc" },
];

type AlertState = {
  message: string;
  title: string;
  variant: "error" | "success";
} | null;

type CoursesResult = {
  data: InstructorCourse[];
  meta: { page: number; total: number; totalPages: number };
};

export function InstructorCoursesContent() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, status } = useAuth();

  const [result, setResult] = useState<CoursesResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestedQuery, setRequestedQuery] = useState<string | null>(null);
  const [latestReviewByCourse, setLatestReviewByCourse] = useState<
    Record<string, InstructorCourseLatestReview>
  >({});
  const [alertState, setAlertState] = useState<AlertState>(null);
  const [deleteTarget, setDeleteTarget] = useState<InstructorCourse | null>(
    null,
  );
  const [submitTarget, setSubmitTarget] = useState<InstructorCourse | null>(
    null,
  );
  const [reviewTarget, setReviewTarget] = useState<InstructorCourse | null>(
    null,
  );
  const [reviewDetail, setReviewDetail] =
    useState<InstructorCourseLatestReview | null>(null);
  const [isDeleteLoading, setIsDeleteLoading] = useState(false);
  const [submittingCourseId, setSubmittingCourseId] = useState<string | null>(
    null,
  );

  const query = useMemo(() => parseCoursesQuery(searchParams), [searchParams]);
  const queryKey = JSON.stringify(query);
  const isLoading = status !== "authenticated" || requestedQuery !== queryKey;

  const loadLatestReviews = useCallback(
    async (courses: InstructorCourse[], token: string) => {
      const entries = await Promise.all(
        courses.map(async (course) => {
          if (!course.id) return null;

          try {
            const review = await getInstructorCourseLatestReview(
              course.id,
              token,
            );

            return [course.id, review] as const;
          } catch {
            return null;
          }
        }),
      );

      const nextMap: Record<string, InstructorCourseLatestReview> = {};

      for (const entry of entries) {
        if (entry) {
          nextMap[entry[0]] = entry[1];
        }
      }

      return nextMap;
    },
    [],
  );

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    let isMounted = true;

    getInstructorCourses(query, accessToken)
      .then(async (nextResult) => {
        if (!isMounted) return;

        setResult(nextResult);
        setError(null);

        const reviews = await loadLatestReviews(
          nextResult.data ?? [],
          accessToken,
        );
        if (isMounted) setLatestReviewByCourse(reviews);
      })
      .catch((loadError) => {
        if (!isMounted) return;

        if (loadError instanceof ApiError && loadError.statusCode === 401) {
          router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
          return;
        }

        setError(getErrorMessage(loadError, "Unable to load your courses."));
      })
      .finally(() => {
        if (isMounted) {
          setRequestedQuery(queryKey);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [
    accessToken,
    loadLatestReviews,
    pathname,
    query,
    queryKey,
    router,
    status,
  ]);

  function applyFilter(updates: Record<string, string>) {
    const nextParams = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        nextParams.set(key, value);
      } else {
        nextParams.delete(key);
      }
    }

    if (!("page" in updates)) {
      nextParams.delete("page");
    }

    const serialized = nextParams.toString();

    router.push(serialized ? `${pathname}?${serialized}` : pathname);
  }

  async function confirmDelete() {
    if (!deleteTarget || !accessToken) return;

    try {
      setIsDeleteLoading(true);

      await deleteInstructorDraftCourse(deleteTarget.id, accessToken);

      setAlertState({
        message: "Draft course deleted.",
        title: "Success",
        variant: "success",
      });
      setDeleteTarget(null);
      setResult((current) =>
        current
          ? {
              ...current,
              data: current.data.filter(
                (course) => course.id !== deleteTarget.id,
              ),
            }
          : current,
      );
    } catch (deleteError) {
      setAlertState({
        message: getErrorMessage(deleteError, "Failed to delete the course."),
        title: "Something went wrong",
        variant: "error",
      });
      setDeleteTarget(null);
    } finally {
      setIsDeleteLoading(false);
    }
  }

  async function confirmSubmit() {
    if (!submitTarget || !accessToken || submittingCourseId) return;
    const currentCourse = result?.data.find(
      (course) => course.id === submitTarget.id,
    );
    if (!currentCourse || !canSubmitCourse(currentCourse.status)) return;

    try {
      setSubmittingCourseId(submitTarget.id);

      const submitted = await submitInstructorCourseForReview(
        submitTarget.id,
        accessToken,
      );

      setAlertState({
        message: "Course submitted for review.",
        title: "Success",
        variant: "success",
      });
      setSubmitTarget(null);
      setResult((current) =>
        current
          ? {
              ...current,
              data: current.data.map((course) =>
                course.id === submitTarget.id
                  ? { ...course, ...submitted }
                  : course,
              ),
            }
          : current,
      );
    } catch (submitError) {
      setAlertState({
        message: getErrorMessage(
          submitError,
          "Failed to submit the course for review.",
        ),
        title: "Something went wrong",
        variant: "error",
      });
      setSubmitTarget(null);
    } finally {
      setSubmittingCourseId(null);
    }
  }

  function requestSubmit(course: InstructorCourse) {
    const lockedMessage = getSubmitLockedMessage(course.status);

    if (lockedMessage) {
      setAlertState({
        message: lockedMessage,
        title: "Cannot submit course",
        variant: "error",
      });
      return;
    }

    setSubmitTarget(course);
  }

  function openReview(course: InstructorCourse) {
    setReviewTarget(course);
    setReviewDetail(latestReviewByCourse[course.id] ?? null);
  }

  if (isLoading) {
    return (
      <p className="py-6 text-muted-foreground" role="status">
        Loading your courses…
      </p>
    );
  }

  if (error) {
    return (
      <div
        className="rounded-xl border border-border bg-card px-5 py-8 text-center"
        role="alert"
      >
        <p className="text-lg font-semibold">Courses unavailable</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          {error}
        </p>
      </div>
    );
  }

  const currentPage = result?.meta?.page ?? query.page;
  const totalPages = result?.meta?.totalPages ?? 1;
  const totalCourses = result?.meta?.total ?? 0;
  const isSearching = Boolean(query.search) || Boolean(query.status);

  return (
    <div className="grid gap-5">
      <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]">
          <form
            aria-label="Find instructor courses"
            className="col-span-2 flex min-w-0 items-end gap-2 md:col-span-1"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              applyFilter({ search: String(formData.get("search") ?? "") });
            }}
          >
            <label className="grid min-w-0 flex-1 gap-1 text-sm font-semibold">
              Search your courses
              <input
                className={filterControl}
                defaultValue={query.search ?? ""}
                name="search"
                placeholder="Course title"
                type="search"
              />
            </label>
            <button className={`${primaryButton} shrink-0`} type="submit">
              <Search aria-hidden="true" size={16} />
              Find courses
            </button>
          </form>

          <label className="grid min-w-0 gap-1 text-sm font-semibold">
            Status
            <select
              className={filterControl}
              onChange={(event) => applyFilter({ status: event.target.value })}
              value={query.status ?? ""}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-sm font-semibold">
            Sort
            <select
              className={filterControl}
              onChange={(event) => applyFilter({ sort: event.target.value })}
              value={`${query.sortField}:${query.sortDirection}`}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className={styles.resultsHeading}>
        <h2 className={styles.resultsTitle}>Your courses</h2>
        <span role="status">
          {totalCourses.toLocaleString("en")}{" "}
          {totalCourses === 1 ? "course" : "courses"}
        </span>
      </div>
      {!result || result.data.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-5 py-8 text-center">
          <h3 className="text-lg font-semibold">No courses found</h3>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            {isSearching
              ? "Try a different search term or clear your filters."
              : "Create your first draft course to start building content."}
          </p>
        </div>
      ) : (
        <>
          <div className="min-w-0 border-t border-border">
            {result.data.map((course) => (
              <InstructorCourseCard
                course={course}
                key={course.id}
                latestReview={latestReviewByCourse[course.id]}
                onDelete={setDeleteTarget}
                onSubmitForReview={requestSubmit}
                onViewReview={openReview}
                submittingCourseId={submittingCourseId}
              />
            ))}
          </div>

          {totalPages > 1 ? (
            <nav
              aria-label="Course pages"
              className="flex flex-wrap items-center justify-center gap-3"
            >
              <button
                className={outlineButton}
                disabled={currentPage <= 1}
                onClick={() => applyFilter({ page: String(currentPage - 1) })}
                type="button"
              >
                Previous
              </button>
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <button
                className={outlineButton}
                disabled={currentPage >= totalPages}
                onClick={() => applyFilter({ page: String(currentPage + 1) })}
                type="button"
              >
                Next
              </button>
            </nav>
          ) : null}
        </>
      )}
      <InstructorModal
        onClose={() => setAlertState(null)}
        open={alertState !== null}
        title={alertState?.title ?? ""}
      >
        <p
          className={
            alertState?.variant === "success" ? "text-success" : "text-danger"
          }
        >
          {alertState?.message}
        </p>
      </InstructorModal>

      <InstructorModal
        onClose={() => setDeleteTarget(null)}
        open={deleteTarget !== null}
        title="Delete draft course"
      >
        <p>
          Are you sure you want to delete{" "}
          <span className="font-semibold text-foreground">
            {deleteTarget?.title}
          </span>
          ? This action cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className={outlineButton}
            disabled={isDeleteLoading}
            onClick={() => setDeleteTarget(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-danger px-4 text-sm font-semibold text-danger-foreground hover:bg-danger/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            disabled={isDeleteLoading}
            onClick={confirmDelete}
            type="button"
          >
            {isDeleteLoading ? "Deleting..." : "Delete"}
          </button>
        </div>
      </InstructorModal>

      <InstructorModal
        onClose={() => setSubmitTarget(null)}
        open={submitTarget !== null}
        title="Submit for review"
      >
        <p>
          Submit{" "}
          <span className="font-semibold text-foreground">
            {submitTarget?.title}
          </span>{" "}
          to the reviewer? The course information will be locked while the
          review is in progress.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className={outlineButton}
            onClick={() => setSubmitTarget(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className={primaryButton}
            disabled={submittingCourseId !== null}
            onClick={confirmSubmit}
            type="button"
          >
            {submittingCourseId ? "Submitting..." : "Submit"}
          </button>
        </div>
      </InstructorModal>
      <InstructorModal
        onClose={() => {
          setReviewTarget(null);
          setReviewDetail(null);
        }}
        open={reviewTarget !== null}
        title="Reviewer feedback"
      >
        {reviewDetail ? (
          <div className="grid gap-4">
            <div className="grid gap-1 text-sm">
              <p>
                <span className="font-semibold text-foreground">
                  Review status:
                </span>{" "}
                {formatEnumLabel(reviewDetail.reviewStatus)}
              </p>
              <p>
                <span className="font-semibold text-foreground">
                  Course status:
                </span>{" "}
                {formatCourseStatusLabel(reviewDetail.courseStatus)}
              </p>
              <p>
                <span className="font-semibold text-foreground">
                  Submitted at:
                </span>{" "}
                {new Date(reviewDetail.submittedAt).toLocaleString("vi-VN")}
              </p>
              <p>
                <span className="font-semibold text-foreground">
                  Reviewed at:
                </span>{" "}
                {reviewDetail.reviewedAt
                  ? new Date(reviewDetail.reviewedAt).toLocaleString("vi-VN")
                  : "-"}
              </p>
            </div>

            <div className="rounded-md border border-border bg-muted/50 p-4">
              <p className="text-sm font-semibold">Reviewer note</p>
              <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-6">
                {reviewDetail.reviewNote?.trim() ||
                  "Reviewer did not leave a note."}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Link
                className={outlineButton}
                href={`/instructor/courses/${reviewDetail.courseId}/edit`}
              >
                Edit Course
              </Link>
              <Link
                className={outlineButton}
                href={`/instructor/courses/${reviewDetail.courseId}/curriculum`}
              >
                Open Curriculum
              </Link>
            </div>
          </div>
        ) : (
          <p>No reviewer feedback found.</p>
        )}
      </InstructorModal>
    </div>
  );
}

function parseCoursesQuery(searchParams: URLSearchParams) {
  const [sortField, sortDirection] = (
    searchParams.get("sort") || "createdAt:desc"
  ).split(":");

  return {
    limit: COURSES_PAGE_SIZE,
    page: clampNumber(searchParams.get("page"), 1, 1),
    search: searchParams.get("search") || undefined,
    sortDirection: (sortDirection as "asc" | "desc") || "desc",
    sortField:
      (sortField as "createdAt" | "title" | "updatedAt") || "createdAt",
    status: searchParams.get("status") || undefined,
  };
}

function clampNumber(value: string | null, fallback: number, min: number) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(Math.trunc(parsed), min);
}
