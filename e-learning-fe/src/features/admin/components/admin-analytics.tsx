"use client";

import Link from "next/link";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import {
  getAnalyticsCourses,
  getAnalyticsOverview,
  getAnalyticsTrends,
  type AnalyticsCourses,
  type AnalyticsMetrics,
  type AnalyticsOverview,
  type AnalyticsTrends,
  type CourseSort,
  type Granularity,
  type ReportPeriod,
} from "../api/admin-analytics-api";
import styles from "./admin-analytics.module.css";

const count = new Intl.NumberFormat("en");
const compactCount = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const money = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "VND",
  currencyDisplay: "code",
});
const dayLabel = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const monthLabel = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
const dateField =
  "mt-1 block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-border bg-card px-3 text-foreground";
const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-3 text-sm font-medium motion-safe:transition-colors hover:bg-muted disabled:opacity-50";
const panel = "min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6";
const metrics: { key: keyof AnalyticsMetrics; label: string }[] = [
  { key: "revenue", label: "Revenue" },
  { key: "paidTransactions", label: "Paid transactions" },
  { key: "newLearners", label: "New learners" },
  { key: "enrollments", label: "New enrollments" },
];

type Filters = ReportPeriod & { granularity: Granularity };
type Result<T> = { key: string; data?: T; failed?: boolean };

function defaultFilters(): Filters {
  const parts = new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Bangkok",
  }).formatToParts(new Date());
  const date = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  const to = `${date.year}-${date.month}-${date.day}`;
  const start = new Date(`${to}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), to, granularity: "DAY" };
}

function formatMetric(key: keyof AnalyticsMetrics, value: number) {
  return (key === "revenue" ? money : count).format(value);
}

function comparison(
  key: keyof AnalyticsMetrics,
  current: number,
  previous: number,
) {
  const previousValue = formatMetric(key, previous);
  if (previous === 0 || current === previous)
    return `Previous period: ${previousValue}`;
  const change = ((current - previous) / previous) * 100;
  return `${change > 0 ? "+" : ""}${change.toFixed(1)}% vs. ${previousValue}`;
}

function TrendsChart({ data }: { data: AnalyticsTrends }) {
  const [metric, setMetric] = useState<keyof AnalyticsMetrics>("revenue");
  const formatDate = data.granularity === "MONTH" ? monthLabel : dayLabel;
  const peak = Math.max(0, ...data.items.map(({ metrics }) => metrics[metric]));
  const step = Math.max(1, Math.ceil(peak / 3));
  const axisTop = step * 3;
  const label = metrics.find(({ key }) => key === metric)?.label;
  const interval = Math.max(1, Math.ceil(data.items.length / 6));

  return (
    <section className={panel} aria-labelledby="analytics-trends">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3
          id="analytics-trends"
          className="text-lg font-semibold tracking-tight"
        >
          Trends
        </h3>
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Metric
          <select
            className={button}
            value={metric}
            onChange={(event) =>
              setMetric(event.target.value as keyof AnalyticsMetrics)
            }
          >
            {metrics.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.chart} aria-hidden="true">
        <div className={styles.chartAxis}>
          {[axisTop, step * 2, step, 0].map((tick) => (
            <span key={tick}>{compactCount.format(tick)}</span>
          ))}
        </div>
        <div className={styles.chartScroll}>
          <div
            className={styles.chartBars}
            style={{
              minWidth: data.items.length * (data.items.length > 12 ? 8 : 32),
            }}
          >
            {data.items.map(({ periodStart, metrics }, index) => {
              const value = metrics[metric];
              const date = formatDate.format(new Date(periodStart));
              return (
                <div
                  key={periodStart}
                  className="flex min-w-0 flex-1 flex-col text-center"
                >
                  <div className="flex min-h-0 flex-1 items-end">
                    <div
                      className={styles.chartBar}
                      style={{
                        height: value
                          ? `max(2px, ${(100 * value) / axisTop}%)`
                          : 0,
                      }}
                      title={`${date}: ${formatMetric(metric, value)}`}
                    />
                  </div>
                  <span className="h-7 pt-2 text-[10px] whitespace-nowrap text-muted-foreground">
                    {index % interval === 0 ? date : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="w-fit min-h-11 cursor-pointer py-3 font-medium text-primary hover:underline">
          View trend values
        </summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th scope="col" className="py-1 text-left">
                  Period
                </th>
                <th scope="col" className="text-right">
                  {label}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.map(({ periodStart, metrics }) => (
                <tr key={periodStart}>
                  <th scope="row" className="py-1 text-left font-normal">
                    {periodStart}
                  </th>
                  <td className="text-right">
                    {formatMetric(metric, metrics[metric])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function AdminAnalytics() {
  const { accessToken } = useAuth();
  const [draft, setDraft] = useState(defaultFilters);
  const [filters, setFilters] = useState(draft);
  const [formError, setFormError] = useState("");
  const [report, setReport] =
    useState<
      Result<{ overview: AnalyticsOverview; trends: AnalyticsTrends }>
    >();
  const [courseReport, setCourseReport] = useState<Result<AnalyticsCourses>>();
  const [reportRetry, setReportRetry] = useState(0);
  const [courseRetry, setCourseRetry] = useState(0);
  const [sort, setSort] = useState<CourseSort>("REVENUE");
  const [page, setPage] = useState(0);
  const { from, to, granularity } = filters;
  const reportKey = `${from}/${to}/${granularity}/${reportRetry}`;
  const courseKey = `${from}/${to}/${sort}/${page}/${courseRetry}`;

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    Promise.all([
      getAnalyticsOverview({ from, to }, accessToken, controller.signal),
      getAnalyticsTrends(
        { from, to },
        granularity,
        accessToken,
        controller.signal,
      ),
    ])
      .then(([overview, trends]) => {
        if (!controller.signal.aborted)
          setReport({ key: reportKey, data: { overview, trends } });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setReport({ key: reportKey, failed: true });
      });
    return () => controller.abort();
  }, [accessToken, from, to, granularity, reportKey]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    getAnalyticsCourses(
      { from, to },
      sort,
      page,
      accessToken,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted)
          setCourseReport({ key: courseKey, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setCourseReport({ key: courseKey, failed: true });
      });
    return () => controller.abort();
  }, [accessToken, from, to, sort, page, courseKey]);

  const summary = report?.key === reportKey ? report : undefined;
  const overview = summary?.data?.overview;
  const courses = courseReport?.key === courseKey ? courseReport : undefined;

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const days =
      (Date.parse(draft.to) - Date.parse(draft.from)) / 86_400_000 + 1;
    if (!Number.isFinite(days) || days < 1 || days > 366) {
      setFormError("Choose a date range of 1 to 366 days.");
      return;
    }
    setFormError("");
    setFilters(draft);
    setPage(0);
  }

  return (
    <section
      className="grid min-w-0 gap-4"
      aria-labelledby="admin-analytics-heading"
    >
      <div className={`${panel} ${styles.overview}`} data-enter>
        <h2
          id="admin-analytics-heading"
          className="text-xl font-semibold tracking-tight sm:text-2xl"
        >
          Reporting period
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Bangkok time (UTC+7). Revenue and paid transactions exclude
          simulations.
        </p>
        <form
          className="mt-4 grid items-end gap-3 text-sm min-[375px]:grid-cols-2 @2xl:grid-cols-[1fr_1fr_1fr_auto]"
          onSubmit={applyFilters}
        >
          <label className="min-w-0">
            From
            <input
              className={dateField}
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
              value={draft.from}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value })
              }
            />
          </label>
          <label className="min-w-0">
            To
            <input
              className={dateField}
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
              value={draft.to}
              onChange={(event) =>
                setDraft({ ...draft, to: event.target.value })
              }
            />
          </label>
          <label className="min-w-0">
            Group by
            <select
              className={dateField}
              value={draft.granularity}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  granularity: event.target.value as Granularity,
                })
              }
            >
              <option value="DAY">Day</option>
              <option value="MONTH">Month</option>
            </select>
          </label>
          <button className={styles.apply} type="submit">
            Apply date range
          </button>
        </form>
        {formError && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {formError}
          </p>
        )}
        {overview && (
          <dl className={styles.metrics}>
            {metrics.map(({ key, label }) => (
              <div key={key} className={styles.metric}>
                <dt className="text-sm font-medium text-muted-foreground">
                  {label}
                </dt>
                <dd className="mt-2 flex flex-wrap items-baseline gap-x-1.5 text-xl leading-tight font-semibold tracking-tight tabular-nums @2xl:text-2xl">
                  {key === "revenue" && (
                    <span className="text-xs tracking-normal text-muted-foreground">
                      {overview.currency}
                    </span>
                  )}
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {count.format(overview.current[key])}
                  </span>
                </dd>
                <dd className="mt-2 text-xs leading-5 text-muted-foreground">
                  {comparison(
                    key,
                    overview.current[key],
                    overview.previous[key],
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {!summary && (
        <p role="status" className={panel}>
          Loading overview and trends…
        </p>
      )}
      {summary?.failed && (
        <div className={panel}>
          <p role="alert">Could not load overview and trends.</p>
          <button
            type="button"
            className={`${button} mt-2`}
            onClick={() => setReportRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {summary?.data && <TrendsChart data={summary.data.trends} />}

      <section className={panel} aria-labelledby="analytics-courses">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3
            id="analytics-courses"
            className="text-lg font-semibold tracking-tight"
          >
            Top courses
          </h3>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            Sort by
            <select
              className={button}
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as CourseSort);
                setPage(0);
              }}
            >
              <option value="REVENUE">Revenue</option>
              <option value="ENROLLMENTS">Enrollments</option>
            </select>
          </label>
        </div>
        {!courses && (
          <p role="status" className="mt-3 text-sm">
            Loading top courses…
          </p>
        )}
        {courses?.failed && (
          <div className="mt-3">
            <p role="alert" className="text-sm">
              Could not load top courses.
            </p>
            <button
              type="button"
              className={`${button} mt-2`}
              onClick={() => setCourseRetry((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {courses?.data && (
          <>
            {courses.data.items.length ? (
              <div className="mt-4">
                <table role="table" className={styles.courseTable}>
                  <thead
                    role="rowgroup"
                    className="border-b border-border text-muted-foreground"
                  >
                    <tr>
                      <th scope="col" className="py-2 pr-3 text-left">
                        Course
                      </th>
                      <th scope="col" className="px-3 text-right">
                        Revenue
                      </th>
                      <th scope="col" className="px-3 text-right">
                        Enrollments
                      </th>
                      <th scope="col" className="pl-3 text-right">
                        At 100% progress
                      </th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup" className="divide-y divide-border">
                    {courses.data.items.map((course) => (
                      <tr
                        key={course.courseId}
                        role="row"
                        className="tabular-nums"
                      >
                        <th
                          scope="row"
                          role="rowheader"
                          className="py-3 pr-3 text-left font-medium"
                        >
                          <Link className="text-primary hover:underline" href={`/admin/courses?courseId=${course.courseId}`}>
                            {course.title}
                          </Link>
                        </th>
                        <td role="cell" className="px-3 text-right">
                          <span aria-hidden="true" className={styles.cellLabel}>
                            Revenue
                          </span>
                          {money.format(course.revenue)}
                        </td>
                        <td role="cell" className="px-3 text-right">
                          <span aria-hidden="true" className={styles.cellLabel}>
                            Enrollments
                          </span>
                          {count.format(course.enrollments)}
                        </td>
                        <td role="cell" className="pl-3 text-right">
                          <span aria-hidden="true" className={styles.cellLabel}>
                            At 100% progress
                          </span>
                          {count.format(course.fullProgressEnrollments)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-muted-foreground">
                  Progress is the current status of enrollments started in this
                  period.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                No course activity in this period.
              </p>
            )}
            {(page > 0 || courses.data.hasNext) && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className={button}
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span className="text-sm">Page {page + 1}</span>
                <button
                  type="button"
                  className={button}
                  disabled={!courses.data.hasNext}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </section>
  );
}
