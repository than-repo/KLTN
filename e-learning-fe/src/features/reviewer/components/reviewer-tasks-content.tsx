"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";

import { getReviewerMyTasks } from "../api/reviewer-api";
import type { ReviewerCourseTask } from "../types/reviewer";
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
  const [{ page, search }, setQuery] = useState({ page: 1, search: "" });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return;

    const controller = new AbortController();
    const query = {
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      sortField: "submittedAt",
      sortDirection: "desc",
    };

    // eslint-disable-next-line react-hooks/set-state-in-effect -- tracks the current request
    setLoading(true);
    setError(null);
    void getReviewerMyTasks(query, accessToken, controller.signal)
      .then(({ data, meta }) => {
        if (controller.signal.aborted) return;
        setResult({
          data: data ?? [],
          meta: {
            page: meta?.page ?? 1,
            total: meta?.total ?? 0,
            totalPages: meta?.totalPages ?? 1,
          },
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Failed to load review tasks.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [accessToken, page, retryCount, search, status]);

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
        onSearch={(value) => setQuery({ page: 1, search: value })}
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
            onClick={() => setRetryCount((count) => count + 1)}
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
            onPrevious={() =>
              setQuery((query) => ({
                ...query,
                page: Math.max(query.page - 1, 1),
              }))
            }
            onNext={() =>
              setQuery((query) => ({
                ...query,
                page: Math.min(query.page + 1, meta.totalPages),
              }))
            }
          >
            Showing {tasks.length} of {meta.total} tasks
          </ReviewerPagination>
        </>
      )}
    </div>
  );
}
