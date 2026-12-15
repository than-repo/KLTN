"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import type { CourseLevel } from "@/features/courses/types/course";
import { formatCourseLevel } from "@/features/courses/utils/course-data";
import styles from "@/features/courses/components/catalog.module.css";
import { ApiError } from "@/lib/api/client";
import { getMyEnrollments } from "../api/enrollment-api";
import { useContinueLearning } from "../hooks/use-continue-learning";
import type {
  EnrollmentStatus,
  MyEnrollmentsProgressFilter,
  MyEnrollmentsQuery,
  MyEnrollmentsSortDirection,
  MyEnrollmentsSortField,
  PaginatedEnrollments,
} from "../types/enrollment";
import { MyCourseCard } from "./my-course-card";
import { MyCoursesPagination } from "./my-courses-pagination";

const MY_COURSES_PAGE_SIZE = 9;

const COURSE_LEVELS: CourseLevel[] = [
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCE",
  "ALL_LEVELS",
];

const ENROLLMENT_STATUSES: Array<
  Extract<EnrollmentStatus, "ACTIVE" | "COMPLETED">
> = ["ACTIVE", "COMPLETED"];

const PROGRESS_FILTERS: Array<{
  label: string;
  value: MyEnrollmentsProgressFilter;
}> = [
  { label: "Not started", value: "not-started" },
  { label: "In progress", value: "in-progress" },
  { label: "Completed", value: "completed" },
];

const SORT_OPTIONS: Array<{
  label: string;
  sortDirection: MyEnrollmentsSortDirection;
  sortField: MyEnrollmentsSortField;
}> = [
  {
    label: "Recently enrolled",
    sortDirection: "desc",
    sortField: "enrolledAt",
  },
  { label: "Oldest enrolled", sortDirection: "asc", sortField: "enrolledAt" },
  { label: "Title A-Z", sortDirection: "asc", sortField: "title" },
  { label: "Title Z-A", sortDirection: "desc", sortField: "title" },
  {
    label: "Progress high to low",
    sortDirection: "desc",
    sortField: "progressPercentage",
  },
  {
    label: "Progress low to high",
    sortDirection: "asc",
    sortField: "progressPercentage",
  },
];

const inputClasses =
  "mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

export function MyCoursesContent() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, status } = useAuth();
  const {
    error: continueError,
    openCourse,
    openingCourseId,
  } = useContinueLearning(accessToken);

  const [result, setResult] = useState<PaginatedEnrollments | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestedQuery, setRequestedQuery] = useState<string | null>(null);
  const pendingRequest = useRef<{
    accessToken: string;
    queryKey: string;
    result: Promise<PaginatedEnrollments>;
  } | null>(null);

  const query = useMemo(
    () => parseMyCoursesQuery(searchParams),
    [searchParams],
  );

  const queryKey = useMemo(() => JSON.stringify(query), [query]);
  const hasActiveFilters = hasMyCoursesFilters(query);
  const isLoading = status !== "authenticated" || requestedQuery !== queryKey;

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    let isMounted = true;

    let request = pendingRequest.current;
    if (request?.accessToken !== accessToken || request.queryKey !== queryKey) {
      request = {
        accessToken,
        queryKey,
        result: getMyEnrollments(query, accessToken),
      };
      pendingRequest.current = request;
    }

    request.result
      .then((nextResult) => {
        if (isMounted) {
          setResult(nextResult);
          setError(null);
        }
      })
      .catch((loadError) => {
        if (!isMounted) {
          return;
        }

        if (loadError instanceof ApiError && loadError.statusCode === 401) {
          router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
          return;
        }

        setError("Unable to load your enrolled courses.");
      })
      .finally(() => {
        if (pendingRequest.current === request) {
          pendingRequest.current = null;
        }
        if (isMounted) {
          setRequestedQuery(queryKey);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [accessToken, pathname, query, queryKey, router, status]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const sortValue = String(formData.get("sort") ?? "");
    const [sortField, sortDirection] = sortValue.split(":");

    setParam(params, "search", formData.get("search"));
    setParam(params, "level", formData.get("level"));
    setParam(params, "status", formData.get("status"));
    setParam(params, "progress", formData.get("progress"));

    if (sortField !== "enrolledAt" || sortDirection !== "desc") {
      setParam(params, "sortField", sortField);
      setParam(params, "sortDirection", sortDirection);
    }

    const queryString = params.toString();

    router.push(queryString ? `${pathname}?${queryString}` : pathname, {
      scroll: false,
    });
  }

  if (isLoading && !result) {
    return (
      <p role="status" className="py-6 text-muted-foreground">
        Loading your courses…
      </p>
    );
  }

  if (error && !isLoading) {
    return (
      <div className="rounded-lg border border-border bg-card px-5 py-14 text-center">
        <p className="text-lg font-semibold">Courses unavailable</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          {error}
        </p>
      </div>
    );
  }

  if (!result || (result.data.length === 0 && !hasActiveFilters)) {
    return (
      <div className="rounded-lg border border-border bg-card px-5 py-14 text-center">
        <p className="text-lg font-semibold">No enrolled courses yet</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Browse the catalog and enroll in a course to see it here.
        </p>
        <Link
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href="/courses"
        >
          Browse courses
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <form
        aria-label="Find enrolled courses"
        className="grid gap-3 rounded-xl border border-border bg-card p-3 sm:p-4"
        key={queryKey}
        onSubmit={handleSubmit}
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
          <label
            className="col-span-full text-sm font-semibold lg:col-span-1"
            htmlFor="myCoursesSearch"
          >
            Search
            <input
              className={inputClasses}
              defaultValue={query.search ?? ""}
              id="myCoursesSearch"
              name="search"
              placeholder="Course title or description"
              type="search"
            />
          </label>

          <label className="text-sm font-semibold" htmlFor="myCoursesLevel">
            Level
            <select
              className={inputClasses}
              defaultValue={query.level ?? ""}
              id="myCoursesLevel"
              name="level"
            >
              <option value="">Any level</option>
              {COURSE_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {formatCourseLevel(level)}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm font-semibold" htmlFor="myCoursesStatus">
            Status
            <select
              className={inputClasses}
              defaultValue={query.status ?? ""}
              id="myCoursesStatus"
              name="status"
            >
              <option value="">Any status</option>
              {ENROLLMENT_STATUSES.map((enrollmentStatus) => (
                <option key={enrollmentStatus} value={enrollmentStatus}>
                  {formatEnrollmentStatus(enrollmentStatus)}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm font-semibold" htmlFor="myCoursesProgress">
            Progress
            <select
              className={inputClasses}
              defaultValue={query.progress ?? ""}
              id="myCoursesProgress"
              name="progress"
            >
              <option value="">Any progress</option>
              {PROGRESS_FILTERS.map((progressFilter) => (
                <option key={progressFilter.value} value={progressFilter.value}>
                  {progressFilter.label}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm font-semibold" htmlFor="myCoursesSort">
            Sort
            <select
              className={inputClasses}
              defaultValue={`${query.sortField ?? "enrolledAt"}:${
                query.sortDirection ?? "desc"
              }`}
              id="myCoursesSort"
              name="sort"
            >
              {SORT_OPTIONS.map((option) => (
                <option
                  key={option.label}
                  value={`${option.sortField}:${option.sortDirection}`}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {hasActiveFilters ? (
            <Link
              className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              href="/my-courses"
              scroll={false}
            >
              Reset filters
            </Link>
          ) : null}
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            type="submit"
          >
            <Search aria-hidden="true" size={16} />
            Find courses
          </button>
        </div>
      </form>

      <div className={styles.resultsHeading}>
        <h2 className={styles.resultsTitle}>Enrolled courses</h2>
        <span role="status">
          {isLoading
            ? "Loading courses…"
            : `${result.meta.total.toLocaleString("en")} ${result.meta.total === 1 ? "course" : "courses"}`}
        </span>
      </div>

      {result.data.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-5 py-14 text-center">
          <p className="text-lg font-semibold">No courses match your filters</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            Try changing the search keyword, filters, or sort order.
          </p>
        </div>
      ) : (
        <div aria-busy={isLoading} className="min-w-0 border-t border-border">
          {result.data.map((enrollment) => (
            <MyCourseCard
              continueError={
                continueError?.courseId === enrollment.courseId
                  ? continueError.message
                  : undefined
              }
              enrollment={enrollment}
              isOpening={openingCourseId === enrollment.courseId}
              key={enrollment.id}
              onContinue={openCourse}
            />
          ))}
        </div>
      )}

      <div inert={isLoading}>
        <MyCoursesPagination meta={result.meta} query={query} />
      </div>
    </div>
  );
}

function parseMyCoursesQuery(
  searchParams: URLSearchParams,
): MyEnrollmentsQuery {
  return {
    limit: MY_COURSES_PAGE_SIZE,
    page: clampNumber(searchParams.get("page"), 1, 1),
    search: getStringParam(searchParams.get("search")),
    level: getCourseLevelParam(searchParams.get("level")),
    status: getEnrollmentStatusParam(searchParams.get("status")),
    progress: getProgressParam(searchParams.get("progress")),
    sortField: getSortFieldParam(searchParams.get("sortField")),
    sortDirection: getSortDirectionParam(searchParams.get("sortDirection")),
  };
}

function clampNumber(
  value: string | null,
  fallback: number,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(Math.max(Math.trunc(parsed), min), max);
}

function getStringParam(value: string | null) {
  const normalizedValue = value?.trim();

  return normalizedValue ? normalizedValue : undefined;
}

function getCourseLevelParam(value: string | null): CourseLevel | undefined {
  const normalizedValue = getStringParam(value);

  return COURSE_LEVELS.includes(normalizedValue as CourseLevel)
    ? (normalizedValue as CourseLevel)
    : undefined;
}

function getEnrollmentStatusParam(
  value: string | null,
): Extract<EnrollmentStatus, "ACTIVE" | "COMPLETED"> | undefined {
  const normalizedValue = getStringParam(value);

  return ENROLLMENT_STATUSES.includes(
    normalizedValue as Extract<EnrollmentStatus, "ACTIVE" | "COMPLETED">,
  )
    ? (normalizedValue as Extract<EnrollmentStatus, "ACTIVE" | "COMPLETED">)
    : undefined;
}

function getProgressParam(
  value: string | null,
): MyEnrollmentsProgressFilter | undefined {
  const normalizedValue = getStringParam(value);

  return PROGRESS_FILTERS.some((progress) => progress.value === normalizedValue)
    ? (normalizedValue as MyEnrollmentsProgressFilter)
    : undefined;
}

function getSortFieldParam(
  value: string | null,
): MyEnrollmentsSortField | undefined {
  const normalizedValue = getStringParam(value);

  return SORT_OPTIONS.some((option) => option.sortField === normalizedValue)
    ? (normalizedValue as MyEnrollmentsSortField)
    : undefined;
}

function getSortDirectionParam(
  value: string | null,
): MyEnrollmentsSortDirection | undefined {
  const normalizedValue = getStringParam(value);

  return normalizedValue === "asc" || normalizedValue === "desc"
    ? normalizedValue
    : undefined;
}

function hasMyCoursesFilters(query: MyEnrollmentsQuery) {
  return Boolean(
    query.search ||
    query.level ||
    query.status ||
    query.progress ||
    query.sortField ||
    query.sortDirection,
  );
}

function setParam(
  params: URLSearchParams,
  name: string,
  value: FormDataEntryValue | string | null,
) {
  const stringValue = String(value ?? "").trim();

  if (stringValue) {
    params.set(name, stringValue);
  }
}

function formatEnrollmentStatus(
  status: Extract<EnrollmentStatus, "ACTIVE" | "COMPLETED">,
) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
