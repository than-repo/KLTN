"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { InstructorModal } from "@/features/instructor/components/instructor-modal";
import {
  buildQueryString,
  getReviewHistory,
  getReviewHistoryDetail,
} from "../api/reviewer-api";
import { formatReviewerDateTime } from "../utils/reviewer-format";
import {
  TablePanel,
  TableEmpty,
  RequestState,
} from "@/components/ui/data-table";
import { TablePagination } from "@/components/ui/table-pagination";
import {
  TableSearch,
  TableToolbar,
  field,
} from "@/components/ui/table-toolbar";
import { ReviewDateRange } from "./review-date-range";
import {
  DecisionIcon,
  ReviewHistoryTable,
  decisions,
} from "./review-history-table";

function useReviewRequest<T>(
  key: string | null,
  load: (key: string, token: string, signal: AbortSignal) => Promise<T>,
  delay = 0,
) {
  const { accessToken } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    token: string;
    attempt: number;
    data?: T;
    failed?: boolean;
  }>();
  useEffect(() => {
    if (!accessToken || key === null) return;
    const controller = new AbortController();
    const request = { key, token: accessToken, attempt };
    const timer = window.setTimeout(async () => {
      try {
        const data = await load(key, accessToken, controller.signal);
        if (!controller.signal.aborted) setResult({ ...request, data });
      } catch {
        if (!controller.signal.aborted) setResult({ ...request, failed: true });
      }
    }, delay);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, key, attempt, load, delay]);
  const current =
    result?.key === key &&
    result.token === accessToken &&
    result.attempt === attempt
      ? result
      : undefined;
  return {
    data: current?.data,
    state: (
      <RequestState
        failed={current?.failed}
        retry={() => setAttempt((n) => n + 1)}
      />
    ),
  };
}

function dateBoundary(value: string, nextDay = false) {
  if (!value) return;
  const date = new Date(value + "T00:00:00");
  if (nextDay) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

const initial = {
  search: "",
  reviewStatus: "",
  from: "",
  to: "",
  sortDirection: "desc",
  page: 1,
};

export function ReviewHistory() {
  const [query, setQuery] = useState(initial);
  const [selected, setSelected] = useState<string>();
  const update = (change: Partial<typeof initial>) =>
    setQuery((prev) => ({ ...prev, page: 1, ...change }));
  const { search, reviewStatus, from, to, sortDirection, page } = query;
  const invalid = Boolean(from && to && from > to);
  const params = buildQueryString({
    page,
    limit: 10,
    search: search.trim(),
    reviewStatus,
    sortDirection,
    from: dateBoundary(from),
    until: dateBoundary(to, true),
  });
  const { data: result, state } = useReviewRequest(
    invalid ? null : params,
    getReviewHistory,
    search ? 250 : 0,
  );
  const filtered = Boolean(search || reviewStatus || from || to);
  return (
    <TablePanel label="Past decisions">
      <TableToolbar className="grid-cols-[minmax(0,1fr)_auto] @2xl:grid-cols-[minmax(0,1fr)_12rem_12rem_auto]">
        <div className="col-span-2 @2xl:col-span-1">
          <TableSearch
            placeholder="Course or instructor"
            value={search}
            maxLength={100}
            onChange={(search) => update({ search })}
          />
        </div>
        <select
          aria-label="Decision"
          className={field}
          value={reviewStatus}
          onChange={(e) => update({ reviewStatus: e.target.value })}
        >
          <option value="">All decisions</option>
          {Object.entries(decisions).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <ReviewDateRange from={from} to={to} onChange={update} />
        <button
          type="button"
          title="Reset filters"
          aria-label="Reset filters"
          disabled={!filtered && sortDirection === "desc"}
          className="col-start-2 row-start-2 inline-flex size-11 items-center justify-center rounded-lg border border-border text-primary transition-colors enabled:hover:bg-muted disabled:opacity-40 @2xl:col-start-auto @2xl:row-start-auto"
          onClick={() => setQuery(initial)}
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
      </TableToolbar>
      {invalid ? (
        <p className="p-5 text-sm text-danger" role="alert">
          The end date must be on or after the start date.
        </p>
      ) : !result ? (
        state
      ) : !result.data.length ? (
        <TableEmpty>
          {filtered
            ? "No reviews match your filters."
            : "Your decisions will appear here after you review a course."}
        </TableEmpty>
      ) : (
        <>
          <ReviewHistoryTable
            rows={result.data}
            onView={setSelected}
            descending={sortDirection === "desc"}
            onSort={() =>
              update({
                sortDirection: sortDirection === "desc" ? "asc" : "desc",
              })
            }
          />
          <TablePagination
            page={page}
            totalPages={result.meta.totalPages}
            onPageChange={(page) => update({ page })}
            summary={
              result.meta.total +
              (result.meta.total === 1 ? " review" : " reviews")
            }
          />
        </>
      )}
      {selected && (
        <InstructorModal
          title="Review details"
          open
          onClose={() => setSelected(undefined)}
        >
          <ReviewDetail id={selected} />
        </InstructorModal>
      )}
    </TablePanel>
  );
}

function ReviewDetail({ id }: { id: string }) {
  const { data, state } = useReviewRequest(id, getReviewHistoryDetail);
  if (!data) return state;
  return (
    <div className="mt-4 grid gap-4 wrap-anywhere text-sm">
      <div>
        <h3 className="text-lg font-semibold">{data.title}</h3>
        <p className="text-muted-foreground">
          {data.instructors.join(", ") || "Instructor unavailable"}
        </p>
      </div>
      <div className="flex items-center gap-2 font-semibold">
        <DecisionIcon status={data.reviewStatus} />
        {decisions[data.reviewStatus].label}
      </div>
      <dl className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Claimed</dt>
          <dd>{formatReviewerDateTime(data.submittedAt)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Reviewed</dt>
          <dd>{formatReviewerDateTime(data.reviewedAt)}</dd>
        </div>
      </dl>
      <div>
        <h3 className="font-semibold">Review note</h3>
        <p className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap leading-6">
          {data.reviewNote || "No note provided."}
        </p>
      </div>
    </div>
  );
}
