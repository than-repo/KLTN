"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  HelpCircle,
  XCircle,
} from "lucide-react";

import { IconBadge } from "@/components/ui/badge";
import { formatEnumLabel } from "@/lib/format-enum-label";
import { formatPaymentMethod } from "@/features/payments/utils/payment-labels";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { getPublicCoursesByIds } from "@/features/courses/api/course-api";
import type { PaginationMeta } from "@/features/courses/types/course";
import { ApiError } from "@/lib/api/client";

import { getPaymentHistory } from "../api/payment-api";
import { InvoiceDownload } from "./invoice-download";
import type {
  GetPaymentsResponse,
  PaymentHistoryCourse,
  PaymentHistoryItem,
  PaymentHistoryScope,
} from "../types/payment";

type PaymentStatusFilter = "ALL" | PaymentHistoryItem["status"];
type PaymentMethodFilter = "ALL" | PaymentHistoryItem["paymentMethod"];
type PaymentSortOption =
  | "CREATED_DESC"
  | "CREATED_ASC"
  | "PAID_DESC"
  | "AMOUNT_DESC"
  | "AMOUNT_ASC"
  | "COURSE_ASC";

const paymentStatusOptions: Array<{
  label: string;
  value: PaymentStatusFilter;
}> = [
  { label: "All statuses", value: "ALL" },
  { label: "Paid", value: "PAID" },
  { label: "Pending", value: "PENDING" },
  { label: "Failed", value: "FAILED" },
  { label: "Cancelled", value: "CANCELLED" },
  { label: "Expired", value: "EXPIRED" },
];

const paymentMethodOptions: Array<{
  label: string;
  value: PaymentMethodFilter;
}> = [
  { label: "All methods", value: "ALL" },
  { label: "SePay", value: "SEPAY" },
  { label: "VNPay", value: "VNPAY" },
  { label: "payOS", value: "PAYOS" },
  { label: "Simulation", value: "SIMULATION" },
];

const paymentSortOptions: Array<{
  label: string;
  value: PaymentSortOption;
}> = [
  { label: "Newest created", value: "CREATED_DESC" },
  { label: "Oldest created", value: "CREATED_ASC" },
  { label: "Paid newest", value: "PAID_DESC" },
  { label: "Amount high-low", value: "AMOUNT_DESC" },
  { label: "Amount low-high", value: "AMOUNT_ASC" },
  { label: "Course A-Z", value: "COURSE_ASC" },
];

const defaultSortOption: PaymentSortOption = "CREATED_DESC";
const PAYMENT_HISTORY_PAGE_SIZE = 10;
const MAX_HISTORY_PAGE =
  Math.floor(2_147_483_647 / PAYMENT_HISTORY_PAGE_SIZE) + 1;

type HistoryRequest = {
  key: string;
  accessToken: string;
} & (
  | { data: GetPaymentsResponse; error?: never }
  | { data?: never; error: string }
);

function getCourseLabel(course: PaymentHistoryCourse) {
  return course.title?.trim() || course.id;
}

function PayerProfileLink({
  userId,
  userFullName,
}: Pick<PaymentHistoryItem, "userId" | "userFullName">) {
  const name = userFullName?.trim();

  if (!name || !userId) {
    return name || "Unknown payer";
  }

  return (
    <Link
      className="font-medium text-primary underline underline-offset-2"
      href={`/users/${encodeURIComponent(userId)}`}
      prefetch={false}
    >
      {name}
    </Link>
  );
}

function PaymentCourse({ course }: { course: PaymentHistoryCourse }) {
  const slug = course.slug?.trim();
  const label = getCourseLabel(course);
  return slug ? (
    <Link
      href={`/courses/${encodeURIComponent(slug)}`}
      className="break-words font-medium text-gray-950 dark:text-foreground hover:underline"
    >
      {label}
    </Link>
  ) : (
    <span className="break-all font-medium text-gray-950 dark:text-foreground">{label}</span>
  );
}

const adminPaymentButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function formatCurrency(amount: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "VND" ? 0 : 2,
  }).format(amount);
}

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return "Not paid yet";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function PaidAtValue({
  value,
  locale,
}: {
  value: string | null;
  locale: string;
}) {
  if (!value) {
    return (
      <span
        aria-label="Not paid yet"
        className="text-muted-foreground"
        title="Not paid yet"
      >
        —
      </span>
    );
  }

  return <>{formatDate(value, locale)}</>;
}

function PaymentStatusBadge({
  status,
}: {
  status: PaymentHistoryItem["status"];
}) {
  const label = formatEnumLabel(status);
  const config =
    status === "PAID"
      ? { Icon: CheckCircle2, variant: "success" as const }
      : status === "PENDING"
        ? { Icon: Clock, variant: "warning" as const }
        : status === "FAILED"
          ? { Icon: XCircle, variant: "danger" as const }
          : status === "CANCELLED"
            ? { Icon: Ban, variant: "neutral" as const }
            : status === "EXPIRED"
              ? { Icon: AlertTriangle, variant: "warning" as const }
              : { Icon: HelpCircle, variant: "neutral" as const };
  const { Icon, variant } = config;

  return (
    <IconBadge
      icon={<Icon className="size-4" />}
      label={label}
      variant={variant}
    />
  );
}

function normalizeSearch(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getDateTimestamp(value: string | null) {
  if (!value) {
    return 0;
  }

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function comparePayments(
  firstPayment: PaymentHistoryItem,
  secondPayment: PaymentHistoryItem,
  sortOption: PaymentSortOption,
) {
  switch (sortOption) {
    case "CREATED_ASC":
      return (
        getDateTimestamp(firstPayment.createdAt) -
        getDateTimestamp(secondPayment.createdAt)
      );
    case "PAID_DESC":
      return (
        getDateTimestamp(secondPayment.paidAt) -
        getDateTimestamp(firstPayment.paidAt)
      );
    case "AMOUNT_DESC":
      return secondPayment.amount - firstPayment.amount;
    case "AMOUNT_ASC":
      return firstPayment.amount - secondPayment.amount;
    case "COURSE_ASC":
      return getCourseLabel(firstPayment.course).localeCompare(
        getCourseLabel(secondPayment.course),
        undefined,
        { sensitivity: "base" },
      );
    case "CREATED_DESC":
    default:
      return (
        getDateTimestamp(secondPayment.createdAt) -
        getDateTimestamp(firstPayment.createdAt)
      );
  }
}

export function PaymentHistoryLoading() {
  return (
    <div
      role="status"
      className="rounded-lg border border-border bg-card px-5 py-14 text-center text-muted-foreground"
    >
      Loading payments…
    </div>
  );
}

export function PaymentHistoryContent({
  scope,
}: {
  scope: PaymentHistoryScope;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { accessToken, invalidateSession, status } = useAuth();
  const [request, setRequest] = useState<HistoryRequest | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [methodFilter, setMethodFilter] = useState<PaymentMethodFilter>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOption, setSortOption] =
    useState<PaymentSortOption>(defaultSortOption);
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>("ALL");

  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isSafeInteger(pageParam) &&
    pageParam > 0 &&
    pageParam <= MAX_HISTORY_PAGE
      ? pageParam
      : 1;
  const queryKey = `${scope}:${page}:${attempt}`;
  const showPayer = scope === "admin";
  const locale = showPayer ? "en-GB" : "vi-VN";
  const currentRequest =
    request?.key === queryKey && request.accessToken === accessToken
      ? request
      : null;
  const result = currentRequest?.data;
  const payments = useMemo(() => result?.data ?? [], [result]);

  const filteredPayments = useMemo(() => {
    const keyword = normalizeSearch(searchTerm);

    const nextPayments = payments.filter((payment) => {
      const searchText = normalizeSearch(
        `${getCourseLabel(payment.course)} ${payment.course.id} ${payment.id} ${payment.userFullName ?? ""}`,
      );

      const matchesSearch = !keyword || searchText.includes(keyword);
      const matchesStatus =
        statusFilter === "ALL" || payment.status === statusFilter;
      const matchesMethod =
        methodFilter === "ALL" || payment.paymentMethod === methodFilter;

      return matchesSearch && matchesStatus && matchesMethod;
    });

    return [...nextPayments].sort((firstPayment, secondPayment) =>
      comparePayments(firstPayment, secondPayment, sortOption),
    );
  }, [methodFilter, payments, searchTerm, sortOption, statusFilter]);

  function resetFilters() {
    setMethodFilter("ALL");
    setSearchTerm("");
    setSortOption(defaultSortOption);
    setStatusFilter("ALL");
  }

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    const controller = new AbortController();
    const requestInfo = { key: queryKey, accessToken };

    getPaymentHistory(
      scope,
      { page, limit: PAYMENT_HISTORY_PAGE_SIZE },
      accessToken,
      controller.signal,
    )
      .then(async (response) => {
        if (controller.signal.aborted) {
          return;
        }

        setRequest({ ...requestInfo, data: response });

        // Payment history remains available when a course is private or the catalog is offline.
        const courseIds = [
          ...new Set(
            response.data
              .filter(
                ({ course }) => !course.title?.trim() || !course.slug?.trim(),
              )
              .map(({ course }) => course.id)
              .filter(Boolean),
          ),
        ];
        if (courseIds.length === 0) {
          return;
        }
        const courses = await getPublicCoursesByIds(courseIds).catch(() => []);
        if (controller.signal.aborted || courses.length === 0) {
          return;
        }
        const coursesById = new Map(
          courses.map((course) => [course.id, course]),
        );
        const data = response.data.map((payment) => {
          const course = coursesById.get(payment.course.id);
          return course
            ? {
                ...payment,
                course: {
                  ...payment.course,
                  title: payment.course.title?.trim() || course.title,
                  slug: payment.course.slug?.trim() || course.slug,
                },
              }
            : payment;
        });
        setRequest({ ...requestInfo, data: { ...response, data } });
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }

        if (error instanceof ApiError && error.statusCode === 401) {
          invalidateSession(accessToken);
          return;
        }

        setRequest({
          ...requestInfo,
          error:
            error instanceof ApiError && error.statusCode === 403
              ? "You do not have access to this payment history."
              : "We could not load payment history.",
        });
      });

    return () => controller.abort();
  }, [accessToken, invalidateSession, page, queryKey, scope, status]);

  if (status !== "authenticated" || !currentRequest) {
    return <PaymentHistoryLoading />;
  }

  if (currentRequest.error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <p>{currentRequest.error}</p>
        <button
          type="button"
          className="font-semibold underline"
          onClick={() => setAttempt(attempt + 1)}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!result) {
    return null;
  }

  if (payments.length === 0) {
    const lastPage = Math.max(result.meta.totalPages, 1);
    return (
      <div className="rounded-xl border border-dashed border-gray-300 dark:border-border bg-white dark:bg-card p-10 text-center">
        <h2 className="text-base font-semibold text-gray-950 dark:text-foreground">
          {page > lastPage ? "This page has no payments" : "No payments yet"}
        </h2>
        {page > lastPage ? (
          <Link
            href={buildPaymentsHref(pathname, lastPage)}
            className="mt-3 inline-block text-sm font-semibold underline"
          >
            Go to page {lastPage}
          </Link>
        ) : !showPayer ? (
          <Link
            href="/courses"
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-gray-950 dark:bg-primary px-4 py-2 text-sm font-medium text-white dark:text-primary-foreground transition hover:bg-gray-800 dark:hover:bg-primary-focus"
          >
            Explore courses
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <div
        className={
          showPayer
            ? "mb-4 rounded-xl border border-border bg-card p-4"
            : "mb-5 rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card p-4 shadow-sm"
        }
      >
        <div
          className={
            showPayer
              ? "grid min-w-0 items-end gap-3 @sm:grid-cols-2 @5xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))_auto]"
              : "grid gap-4 lg:grid-cols-[minmax(0,1fr)_180px_180px_200px_auto] lg:items-end"
          }
          data-payment-history-filters=""
        >
          <label
            className={
              showPayer
                ? "min-w-0 text-sm font-semibold text-foreground"
                : "text-sm font-semibold text-gray-950 dark:text-foreground"
            }
          >
            Search this page
            <input
              className={
                showPayer
                  ? "mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-base font-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  : "mt-2 min-h-11 w-full rounded-lg border border-gray-200 dark:border-border bg-white dark:bg-card px-3 text-sm font-normal text-gray-950 dark:text-foreground outline-none transition placeholder:text-gray-400 dark:placeholder:text-muted-foreground focus:border-gray-950 dark:focus:border-ring"
              }
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={
                showPayer
                  ? "Course, payment ID, or payer name"
                  : "Course or payment ID"
              }
              type="search"
              value={searchTerm}
            />
          </label>

          <label
            className={
              showPayer
                ? "min-w-0 text-sm font-semibold text-foreground"
                : "text-sm font-semibold text-gray-950 dark:text-foreground"
            }
          >
            Status
            <select
              className={
                showPayer
                  ? "mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-base font-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  : "mt-2 min-h-11 w-full rounded-lg border border-gray-200 dark:border-border bg-white dark:bg-card px-3 text-sm font-normal text-gray-950 dark:text-foreground outline-none transition focus:border-gray-950 dark:focus:border-ring"
              }
              onChange={(event) =>
                setStatusFilter(event.target.value as PaymentStatusFilter)
              }
              value={statusFilter}
            >
              {paymentStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label
            className={
              showPayer
                ? "min-w-0 text-sm font-semibold text-foreground"
                : "text-sm font-semibold text-gray-950 dark:text-foreground"
            }
          >
            Method
            <select
              className={
                showPayer
                  ? "mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-base font-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  : "mt-2 min-h-11 w-full rounded-lg border border-gray-200 dark:border-border bg-white dark:bg-card px-3 text-sm font-normal text-gray-950 dark:text-foreground outline-none transition focus:border-gray-950 dark:focus:border-ring"
              }
              onChange={(event) =>
                setMethodFilter(event.target.value as PaymentMethodFilter)
              }
              value={methodFilter}
            >
              {paymentMethodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label
            className={
              showPayer
                ? "min-w-0 text-sm font-semibold text-foreground"
                : "text-sm font-semibold text-gray-950 dark:text-foreground"
            }
          >
            Sort
            <select
              className={
                showPayer
                  ? "mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-base font-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  : "mt-2 min-h-11 w-full rounded-lg border border-gray-200 dark:border-border bg-white dark:bg-card px-3 text-sm font-normal text-gray-950 dark:text-foreground outline-none transition focus:border-gray-950 dark:focus:border-ring"
              }
              onChange={(event) =>
                setSortOption(event.target.value as PaymentSortOption)
              }
              value={sortOption}
            >
              {paymentSortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <button
            className={
              showPayer
                ? `${adminPaymentButton} w-fit`
                : "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-200 dark:border-border px-4 text-sm font-medium text-gray-950 dark:text-foreground transition hover:bg-gray-50 dark:hover:bg-muted"
            }
            onClick={resetFilters}
            type="button"
          >
            Reset filters
          </button>
        </div>
      </div>

      <div
        className={
          showPayer
            ? "mb-3"
            : "mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        }
      >
        <p
          className={
            showPayer
              ? "text-sm text-muted-foreground"
              : "text-sm text-gray-600 dark:text-muted-foreground"
          }
        >
          {filteredPayments.length} of {payments.length} payment
          {payments.length !== 1 ? "s" : ""} shown on this page ·{" "}
          {result.meta.total} total
        </p>

        {!showPayer && (
          <Link
            href="/courses"
            className="inline-flex w-fit items-center justify-center rounded-lg bg-gray-950 dark:bg-primary px-4 py-2 text-sm font-medium text-white dark:text-primary-foreground transition hover:bg-gray-800 dark:hover:bg-primary-focus"
          >
            Browse courses
          </Link>
        )}
      </div>

      {filteredPayments.length === 0 ? (
        <div
          className={
            showPayer
              ? "rounded-xl border border-border bg-card p-4"
              : "rounded-xl border border-dashed border-gray-300 dark:border-border bg-white dark:bg-card p-10 text-center"
          }
        >
          <h2 className="text-base font-semibold text-gray-950 dark:text-foreground">
            No payments match your filters
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">
            Try changing the search, status, method, or sort options.
          </p>
          <button
            className={
              showPayer
                ? `${adminPaymentButton} mt-3`
                : "mt-5 inline-flex items-center justify-center rounded-lg border border-gray-200 dark:border-border px-4 py-2 text-sm font-medium text-gray-950 dark:text-foreground transition hover:bg-gray-50 dark:hover:bg-muted"
            }
            onClick={resetFilters}
            type="button"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <>
          <div
            className={
              showPayer
                ? "hidden overflow-x-auto rounded-xl border border-border bg-card @5xl:block [&_thead]:bg-muted [&_th]:px-3 [&_td]:px-3 [&_tr>:first-child]:pl-4 [&_tr>:last-child]:pr-4"
                : "hidden overflow-x-auto rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card shadow-sm md:block"
            }
          >
            <table className="min-w-full divide-y divide-gray-200 dark:divide-border">
              <thead className="bg-gray-50 dark:bg-muted">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                    Course
                  </th>
                  {showPayer && (
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                      Payer
                    </th>
                  )}
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                    Amount
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                    Method
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                    Status
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                    Paid at
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
                    Created at
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-border">
                {filteredPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-muted">
                    <td className="px-5 py-4">
                      <PaymentCourse course={payment.course} />
                      <div className="mt-1 break-all text-xs text-gray-500 dark:text-muted-foreground">
                        #{payment.id}
                      </div>
                      {!showPayer && payment.status === "PAID" && payment.paidAt && (
                        <InvoiceDownload paymentId={payment.id} simulated={payment.paymentMethod === "SIMULATION"} />
                      )}
                    </td>
                    {showPayer && (
                      <td className="min-w-36 break-all px-5 py-4 text-xs text-gray-700 dark:text-muted-foreground">
                        <PayerProfileLink
                          userId={payment.userId}
                          userFullName={payment.userFullName}
                        />
                      </td>
                    )}

                    <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-gray-950 dark:text-foreground">
                      {formatCurrency(payment.amount, payment.currency, locale)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-700 dark:text-muted-foreground">
                      {formatPaymentMethod(payment.paymentMethod)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <PaymentStatusBadge status={payment.status} />
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-700 dark:text-muted-foreground">
                      <PaidAtValue value={payment.paidAt} locale={locale} />
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-700 dark:text-muted-foreground">
                      {formatDate(payment.createdAt, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className={
              showPayer
                ? "grid gap-3 @2xl:grid-cols-2 @5xl:hidden"
                : "space-y-4 md:hidden"
            }
          >
            {filteredPayments.map((payment) => (
              <article
                key={payment.id}
                className={
                  showPayer
                    ? "min-w-0 rounded-xl border border-border bg-card p-4"
                    : "rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card p-4 shadow-sm"
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <PaymentCourse course={payment.course} />
                    <p className="mt-1 break-all text-xs text-gray-500 dark:text-muted-foreground">
                      #{payment.id}
                    </p>
                    {!showPayer && payment.status === "PAID" && payment.paidAt && (
                      <InvoiceDownload paymentId={payment.id} simulated={payment.paymentMethod === "SIMULATION"} />
                    )}
                  </div>

                  <PaymentStatusBadge status={payment.status} />
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-3 text-sm">
                  {showPayer && (
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-gray-500 dark:text-muted-foreground">Payer</dt>
                      <dd className="break-all text-right text-gray-950 dark:text-foreground">
                        <PayerProfileLink
                          userId={payment.userId}
                          userFullName={payment.userFullName}
                        />
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500 dark:text-muted-foreground">Amount</dt>
                    <dd className="font-medium text-gray-950 dark:text-foreground">
                      {formatCurrency(payment.amount, payment.currency, locale)}
                    </dd>
                  </div>

                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500 dark:text-muted-foreground">Method</dt>
                    <dd className="text-gray-950 dark:text-foreground">
                      {formatPaymentMethod(payment.paymentMethod)}
                    </dd>
                  </div>

                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500 dark:text-muted-foreground">Paid at</dt>
                    <dd className="text-right text-gray-950 dark:text-foreground">
                      <PaidAtValue value={payment.paidAt} locale={locale} />
                    </dd>
                  </div>

                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500 dark:text-muted-foreground">Created at</dt>
                    <dd className="text-right text-gray-950 dark:text-foreground">
                      {formatDate(payment.createdAt, locale)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </>
      )}

      <PaymentHistoryPagination
        compact={showPayer}
        meta={result.meta}
        pathname={pathname}
      />
    </div>
  );
}

function PaymentHistoryPagination({
  compact,
  meta,
  pathname,
}: {
  compact: boolean;
  meta: PaginationMeta;
  pathname: string;
}) {
  if (compact && meta.totalPages <= 1) return null;

  const pages = getVisiblePages(meta.page, meta.totalPages);

  return (
    <nav
      aria-label="Payment history pages"
      className={
        compact
          ? "mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"
          : "relative z-10 mt-5 flex w-full flex-col items-center justify-between gap-3 rounded-lg border border-gray-200 dark:border-border bg-white dark:bg-card p-4 shadow-sm sm:flex-row"
      }
    >
      <p className="text-sm text-gray-600 dark:text-muted-foreground">
        Page {meta.page} of {Math.max(meta.totalPages, 1)}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <PaymentPaginationLink
          compact={compact}
          disabled={!meta.hasPreviousPage}
          href={buildPaymentsHref(pathname, meta.page - 1)}
          label="Previous"
        />
        <div className="flex items-center gap-2">
          {pages.map((page) => (
            <Link
              aria-current={page === meta.page ? "page" : undefined}
              className={[
                compact
                  ? "inline-flex size-11 items-center justify-center rounded-lg border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  : "inline-flex size-9 items-center justify-center rounded-md border text-sm",
                page === meta.page
                  ? compact
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-gray-950 bg-gray-950 dark:bg-primary text-white dark:text-primary-foreground"
                  : compact
                    ? "border-border bg-card text-primary hover:bg-muted"
                    : "border-gray-200 dark:border-border text-gray-950 dark:text-foreground hover:border-gray-950",
              ].join(" ")}
              href={buildPaymentsHref(pathname, page)}
              key={page}
            >
              {page}
            </Link>
          ))}
        </div>
        <PaymentPaginationLink
          compact={compact}
          disabled={!meta.hasNextPage}
          href={buildPaymentsHref(pathname, meta.page + 1)}
          label="Next"
        />
      </div>
    </nav>
  );
}

function PaymentPaginationLink({
  compact,
  disabled,
  href,
  label,
}: {
  compact: boolean;
  disabled: boolean;
  href: string;
  label: string;
}) {
  if (disabled) {
    return (
      <span
        className={
          compact
            ? "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm text-muted-foreground opacity-60"
            : "inline-flex min-h-9 items-center justify-center rounded-md border border-gray-200 dark:border-border px-4 text-sm text-gray-500 dark:text-muted-foreground opacity-60"
        }
      >
        {label}
      </span>
    );
  }

  return (
    <Link
      className={
        compact
          ? adminPaymentButton
          : "inline-flex min-h-9 items-center justify-center rounded-md border border-gray-200 dark:border-border px-4 text-sm font-semibold text-gray-950 dark:text-foreground transition hover:border-gray-950"
      }
      href={href}
    >
      {label}
    </Link>
  );
}

function buildPaymentsHref(pathname: string, page: number) {
  return page > 1 ? `${pathname}?page=${page}` : pathname;
}

function getVisiblePages(currentPage: number, totalPages: number) {
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  const pages: number[] = [];

  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }

  return pages;
}
