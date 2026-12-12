"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api/client";

import { getReviewerMyTasks } from "../api/reviewer-api";
import type { PaginatedResponse, ReviewerCourseTask } from "../types/reviewer";
import { ReviewerTaskCard } from "./reviewer-task-card";

import {
  ReviewerListHeading,
  ReviewerPagination,
  secondaryReviewButton,
} from "./reviewer-list-controls";

const PAGE_SIZE = 10;

type TasksResult = {
  data: ReviewerCourseTask[];
  meta: { page: number; total: number; totalPages: number };
};

export function ReviewerTasksContent({
  onBrowseAvailable,
}: {
  onBrowseAvailable: () => void;
}) {
  const { accessToken, status } = useAuth();
  const [result, setResult] = useState<TasksResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const query = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      sortField: "submittedAt",
      sortDirection: "desc" as const,
    }),
    [page, search],
  );

  const loadTasks = useCallback(async () => {
    if (status !== "authenticated" || !accessToken) {
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const payload = await getReviewerMyTasks(query, accessToken);
      const data: PaginatedResponse<ReviewerCourseTask> =
        payload as unknown as PaginatedResponse<ReviewerCourseTask>;
      setResult({
        data: data.data ?? [],
        meta: {
          page: data.meta?.page ?? 1,
          total: data.meta?.total ?? 0,
          totalPages: data.meta?.totalPages ?? 1,
        },
      });
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message || "Failed to load review tasks.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, query, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch must update local state on mount
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset page when search changes
    setPage(1);
  }, [search]);

  if (status !== "authenticated") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading review tasks…
      </p>
    );
  }

  const tasks = result?.data ?? [];
  const meta = result?.meta ?? { page: 1, total: 0, totalPages: 1 };

  return (
    <div className="grid min-w-0 gap-4">
      <ReviewerListHeading
        title="My Review Tasks"
        label="Search review tasks"
        search={search}
        onSearch={setSearch}
      />
      {error ? (
        <div
          className="grid justify-items-start gap-2 rounded-xl border border-border bg-card p-4"
          role="alert"
        >
          <h3 className="font-semibold">Unable to load review tasks</h3>
          <p className="text-sm text-muted-foreground">{error}</p>
          <button
            className={secondaryReviewButton}
            onClick={loadTasks}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : (loading || !result) && tasks.length === 0 ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground"
        >
          Loading review tasks…
        </p>
      ) : tasks.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h3 className="font-semibold">
            {search ? "No matching courses" : "No review tasks"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {search
              ? "Try a different search."
              : "Claim a course from the Available Courses tab."}
          </p>
          <button
            className={`${secondaryReviewButton} mt-3`}
            onClick={onBrowseAvailable}
            type="button"
          >
            Browse available courses
          </button>
        </div>
      ) : (
        <>
          <div className="divide-y divide-border" aria-busy={loading}>
            {tasks.map((task) => (
              <ReviewerTaskCard key={task.reviewId} task={task} />
            ))}
          </div>
          <ReviewerPagination
            loading={loading}
            page={meta.page}
            totalPages={meta.totalPages}
            onPrevious={() => setPage((p) => Math.max(p - 1, 1))}
            onNext={() => setPage((p) => Math.min(p + 1, meta.totalPages))}
          >
            Showing {tasks.length} of {meta.total} tasks
          </ReviewerPagination>
        </>
      )}
    </div>
  );
}
