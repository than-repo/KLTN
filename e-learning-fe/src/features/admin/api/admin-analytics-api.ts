import { apiRequest } from "@/lib/api/client";
import { getSpringApiBaseUrl } from "@/lib/config/env";

export type ReportPeriod = { from: string; to: string };
export type Granularity = "DAY" | "MONTH";
export type CourseSort = "REVENUE" | "ENROLLMENTS";

export type AnalyticsMetrics = {
  revenue: number;
  paidTransactions: number;
  newLearners: number;
  enrollments: number;
};

export type AnalyticsOverview = {
  period: ReportPeriod;
  previousPeriod: ReportPeriod;
  timeZone: string;
  currency: string;
  current: AnalyticsMetrics;
  previous: AnalyticsMetrics;
};

export type AnalyticsTrends = {
  granularity: Granularity;
  items: { periodStart: string; metrics: AnalyticsMetrics }[];
};

export type AnalyticsCourses = {
  items: {
    courseId: string;
    title: string;
    revenue: number;
    enrollments: number;
    fullProgressEnrollments: number;
  }[];
  page: number;
  size: number;
  hasNext: boolean;
};

function analyticsRequest<T>(
  resource: string,
  query: Record<string, string>,
  accessToken: string,
  signal: AbortSignal,
) {
  const params = new URLSearchParams(query);
  return apiRequest<T>(
    `${getSpringApiBaseUrl()}/api/admin/analytics/${resource}?${params}`,
    {
      accessToken,
      signal,
      cache: "no-store",
    },
  );
}

export function getAnalyticsOverview(
  period: ReportPeriod,
  accessToken: string,
  signal: AbortSignal,
) {
  return analyticsRequest<AnalyticsOverview>(
    "overview",
    period,
    accessToken,
    signal,
  );
}

export function getAnalyticsTrends(
  period: ReportPeriod,
  granularity: Granularity,
  accessToken: string,
  signal: AbortSignal,
) {
  return analyticsRequest<AnalyticsTrends>(
    "trends",
    { ...period, granularity },
    accessToken,
    signal,
  );
}

export function getAnalyticsCourses(
  period: ReportPeriod,
  sort: CourseSort,
  page: number,
  accessToken: string,
  signal: AbortSignal,
) {
  return analyticsRequest<AnalyticsCourses>(
    "courses",
    { ...period, sort, page: String(page), size: "10" },
    accessToken,
    signal,
  );
}
