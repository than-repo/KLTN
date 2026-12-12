"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api/client";

import { getReviewerAvailableCourses } from "../api/reviewer-api";
import type { ReviewerCourseSummary } from "../types/reviewer";
import { ReviewerCourseCard } from "./reviewer-course-card";

import {
  ReviewerListHeading,
  ReviewerPagination,
  secondaryReviewButton,
} from "./reviewer-list-controls";

const PAGE_SIZE = 10;

type AvailableResult = {
  data: ReviewerCourseSummary[];
  meta: { page: number; total: number; totalPages: number };
};

export function ReviewerAvailableContent() {
  const { accessToken, status } = useAuth();
  const [result, setResult] = useState<AvailableResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const loadVersion = useRef(0);

  const query = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      sortField: "updatedAt",
      sortDirection: "desc" as const,
    }),
    [page, search],
  );

  const loadCourses = useCallback(async () => {
    const version = ++loadVersion.current;
    if (status !== "authenticated" || !accessToken) {
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await getReviewerAvailableCourses(query, accessToken);
      if (version !== loadVersion.current) return;

      const totalPages = Math.max(1, data.meta?.totalPages ?? 1);
      if (query.page > totalPages) {
        setPage(totalPages);
        return;
      }
      setResult({
        data: data.data ?? [],
        meta: {
          page: data.meta?.page ?? query.page,
          total: data.meta?.total ?? 0,
          totalPages,
        },
      });
    } catch (err) {
      if (version !== loadVersion.current) return;
      const apiError = err as ApiError;
      setError(apiError.message || "Failed to load available courses.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [accessToken, query, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch must update local state on mount
    loadCourses();
  }, [loadCourses, refreshCount]);

  function removeUnavailableCourse(courseId: string) {
    loadVersion.current += 1;
    setResult(
      (current) =>
        current && {
          ...current,
          data: current.data.filter((course) => course.id !== courseId),
        },
    );
    setRefreshCount((count) => count + 1);
  }

  if (status !== "authenticated") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading available courses…
      </p>
    );
  }

  const courses = result?.data ?? [];
  const meta = result?.meta ?? { page: 1, total: 0, totalPages: 1 };

  return (
    <div className="grid min-w-0 gap-4">
      <ReviewerListHeading
        title="Available Courses"
        label="Search available courses"
        search={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />
      {error ? (
        <div
          className="grid justify-items-start gap-2 rounded-xl border border-border bg-card p-4"
          role="alert"
        >
          <h3 className="font-semibold">Unable to load available courses</h3>
          <p className="text-sm text-muted-foreground">{error}</p>
          <button
            className={secondaryReviewButton}
            onClick={loadCourses}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : (loading || !result) && courses.length === 0 ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground"
        >
          Loading available courses…
        </p>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h3 className="font-semibold">
            {search ? "No matching courses" : "No available courses"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {search
              ? "Try a different search."
              : "Courses submitted in your review categories will appear here."}
          </p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-border" aria-busy={loading}>
            {courses.map((course) => (
              <ReviewerCourseCard
                key={course.id}
                course={course}
                onUnavailable={removeUnavailableCourse}
              />
            ))}
          </div>
          <ReviewerPagination
            loading={loading}
            page={meta.page}
            totalPages={meta.totalPages}
            onPrevious={() => setPage((p) => Math.max(p - 1, 1))}
            onNext={() => setPage((p) => Math.min(p + 1, meta.totalPages))}
          >
            Showing {courses.length} of {meta.total} courses
          </ReviewerPagination>
        </>
      )}
    </div>
  );
}
