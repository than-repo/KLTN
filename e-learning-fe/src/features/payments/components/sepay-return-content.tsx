"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { formatEnumLabel } from "@/lib/format-enum-label";
import { formatPaymentMethod } from "@/features/payments/utils/payment-labels";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { getPublicCoursesByIds } from "@/features/courses/api/course-api";
import { getCourseEnrollmentStatus } from "@/features/enrollments/api/enrollment-api";

import { verifySepayReturn } from "../api/payment-api";
import { InvoiceDownload } from "./invoice-download";
import type { SepayReturnResult } from "../types/payment";

type ReturnState =
  | { status: "loading" }
  | { queryString: string; result: SepayReturnResult; status: "verified" }
  | { message: string; queryString: string; status: "error" };

type EnrollmentAccessState = "idle" | "checking" | "ready" | "processing";

export function SepayReturnContent() {
  const searchParams = useSearchParams();
  const queryString = useMemo(() => searchParams.toString(), [searchParams]);
  const { accessToken, status: authStatus } = useAuth();
  const [returnState, setReturnState] = useState<ReturnState>({
    status: "loading",
  });
  const [accessState, setAccessState] = useState<EnrollmentAccessState>("idle");
  const [verificationRun, setVerificationRun] = useState(0);
  const [pollFinished, setPollFinished] = useState(false);
  const [linkedCourse, setLinkedCourse] = useState<{
    id: string;
    slug: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    if (!queryString) return;

    let isMounted = true;
    let timer: number | undefined;
    let attempts = 0;
    let receivedStatus = false;
    const maxAttempts = 6;

    async function pollPayment() {
      attempts += 1;
      try {
        const result = await verifySepayReturn(queryString);
        if (!isMounted) return;
        receivedStatus = true;
        setReturnState({ queryString, result, status: "verified" });
        if (result.status !== "pending") return;
      } catch (error) {
        if (!isMounted) return;
        if (!receivedStatus) {
          setReturnState({
            message:
              error instanceof Error
                ? error.message
                : "Payment verification failed.",
            queryString,
            status: "error",
          });
          return;
        }
      }
      if (attempts < maxAttempts) {
        timer = window.setTimeout(pollPayment, 2000);
      } else {
        setPollFinished(true);
      }
    }

    void pollPayment();
    return () => {
      isMounted = false;
      window.clearTimeout(timer);
    };
  }, [queryString, verificationRun]);

  const isCurrentReturnState =
    returnState.status !== "loading" && returnState.queryString === queryString;
  const verifiedResult =
    isCurrentReturnState && returnState.status === "verified"
      ? returnState.result
      : null;
  const isPaidResult =
    verifiedResult?.status === "success" ||
    verifiedResult?.status === "already_paid";
  const courseId = verifiedResult?.payment.courseId;
  const course = linkedCourse?.id === courseId ? linkedCourse : null;
  const courseHref = course
    ? `/courses/${encodeURIComponent(course.slug)}`
    : null;

  useEffect(() => {
    if (!courseId) return;

    let active = true;
    void getPublicCoursesByIds([courseId])
      .then((courses) => {
        if (active)
          setLinkedCourse(courses.find(({ id }) => id === courseId) ?? null);
      })
      .catch(() => {
        if (active) setLinkedCourse(null);
      });

    return () => {
      active = false;
    };
  }, [courseId]);

  useEffect(() => {
    if (!isPaidResult || !verifiedResult) {
      return;
    }

    if (authStatus !== "authenticated" || !accessToken) {
      return;
    }

    let isMounted = true;
    let attempts = 0;
    let timeoutId: number | null = null;

    const pollEnrollment = async () => {
      attempts += 1;
      setAccessState("checking");

      try {
        const result = await getCourseEnrollmentStatus(
          verifiedResult.payment.courseId,
          accessToken,
        );

        if (!isMounted) {
          return;
        }

        if (result.enrolled) {
          setAccessState("ready");
          return;
        }
      } catch {
        if (!isMounted) {
          return;
        }
      }

      if (!isMounted) {
        return;
      }

      if (attempts >= 5) {
        setAccessState("processing");
        return;
      }

      timeoutId = window.setTimeout(pollEnrollment, 2000);
    };

    timeoutId = window.setTimeout(pollEnrollment, 0);

    return () => {
      isMounted = false;

      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [accessToken, authStatus, isPaidResult, verifiedResult]);

  if (!queryString) {
    return (
      <ReturnShell
        eyebrow="Verification error"
        title="Payment could not be verified"
      >
        <p className="leading-7 text-muted-foreground">
          SePay did not return payment information.
        </p>
        <ReturnActions>
          <ActionLink href="/courses">Back to courses</ActionLink>
        </ReturnActions>
      </ReturnShell>
    );
  }

  if (!isCurrentReturnState) {
    return (
      <ReturnShell eyebrow="SePay return" title="Verifying your payment...">
        <p className="leading-7 text-muted-foreground">
          Please keep this page open while we confirm the payment details.
        </p>
      </ReturnShell>
    );
  }

  if (returnState.status === "error") {
    return (
      <ReturnShell
        eyebrow="Verification error"
        title="Payment could not be verified"
      >
        <p className="leading-7 text-muted-foreground">{returnState.message}</p>
        <ReturnActions>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-background px-5 text-sm font-semibold hover:border-primary hover:text-primary"
            onClick={() => {
              setReturnState({ status: "loading" });
              setVerificationRun((run) => run + 1);
            }}
            type="button"
          >
            Retry
          </button>
          <ActionLink href="/courses">Back to courses</ActionLink>
        </ReturnActions>
      </ReturnShell>
    );
  }

  const result = returnState.result;

  if (
    result.status === "failed" ||
    result.status === "cancelled" ||
    result.status === "expired" ||
    result.status === "unknown"
  ) {
    return (
      <ReturnShell
        eyebrow="Payment not completed"
        title="SePay did not confirm payment"
      >
        <p className="leading-7 text-muted-foreground">
          No course access was granted. Return to checkout to try again. If a
          SePay order is still pending, cancel it there before creating a
          replacement.
        </p>
        <PaymentSummary result={result} />
        <ReturnActions>
          {courseHref ? (
            <>
              <ActionLink href={`${courseHref}/payment`}>Try again</ActionLink>
              <ActionLink href={courseHref} variant="secondary">
                Back to course
              </ActionLink>
            </>
          ) : (
            <ActionLink href="/courses">Back to courses</ActionLink>
          )}
        </ReturnActions>
      </ReturnShell>
    );
  }

  if (result.status === "pending") {
    return (
      <ReturnShell eyebrow="Payment pending" title="Payment is being verified">
        <p className="leading-7 text-muted-foreground">
          {pollFinished ? "We haven’t received confirmation from SePay yet." : "We’re checking your payment with SePay."}
          {" "}If you already paid, keep your transaction reference and don’t pay again.
        </p>
        {pollFinished && (
          <button type="button" className="mt-3 min-h-11 font-semibold text-primary hover:underline"
            onClick={() => { setPollFinished(false); setVerificationRun((run) => run + 1); }}>
            Check payment again
          </button>
        )}
        {course ? (
          <p className="mt-3 text-sm font-semibold">{course.title}</p>
        ) : null}
        <PaymentSummary result={result} />
        <ReturnActions>
          {courseHref ? (
            <ActionLink href={`${courseHref}/payment`} variant="secondary">
              Back to checkout
            </ActionLink>
          ) : null}
          <ActionLink href="/my-courses">Go to My Courses</ActionLink>
        </ReturnActions>
      </ReturnShell>
    );
  }

  if (result.status === "already_paid") {
    return (
      <ReturnShell
        eyebrow="Already paid"
        title={
          accessState === "ready"
            ? "You can continue learning now"
            : "Payment received, access is processing"
        }
      >
        <p className="leading-7 text-muted-foreground">
          You’ve already paid for this course. You won’t need to pay again.
        </p>
        {course ? (
          <p className="mt-3 text-sm font-semibold">{course.title}</p>
        ) : null}
        {accessState === "checking" ? (
          <p className="mt-3 rounded-md border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
            Checking whether your course access is active...
          </p>
        ) : null}
        <PaymentSummary result={result} />
        <ReturnActions>
          {accessState === "ready" && courseHref ? (
            <ActionLink href={`${courseHref}/learn`}>
              Continue learning
            </ActionLink>
          ) : (
            <ActionLink href="/my-courses">Go to My Courses</ActionLink>
          )}
          {courseHref ? (
            <ActionLink href={courseHref} variant="secondary">
              View course
            </ActionLink>
          ) : null}
        </ReturnActions>
      </ReturnShell>
    );
  }

  // Default success case
  return (
    <ReturnShell
      eyebrow="Payment received"
      title={
        accessState === "ready"
          ? "You can continue learning now"
          : "Payment received, access is processing"
      }
    >
      <p className="leading-7 text-muted-foreground">
        SePay confirmed your payment. You can find the invoice in My Payments.
      </p>
      {course ? (
        <p className="mt-3 text-sm font-semibold">{course.title}</p>
      ) : null}
      {accessState === "checking" ? (
        <p className="mt-3 rounded-md border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
          Checking whether your course access is active...
        </p>
      ) : null}
      <PaymentSummary result={result} />
      <ReturnActions>
        {accessState === "ready" && courseHref ? (
          <ActionLink href={`${courseHref}/learn`}>
            Continue learning
          </ActionLink>
        ) : (
          <ActionLink href="/my-courses">Go to My Courses</ActionLink>
        )}
        {courseHref ? (
          <ActionLink href={courseHref} variant="secondary">
            View course
          </ActionLink>
        ) : null}
      </ReturnActions>
    </ReturnShell>
  );
}

function PaymentSummary({ result }: { result: SepayReturnResult }) {
  return (
    <dl className="mt-6 grid gap-3 border-y border-border py-4 text-sm">
      <SummaryRow
        label="Status"
        value={formatEnumLabel(result.payment.status)}
      />
      <SummaryRow
        label="Amount"
        value={`${result.payment.amount.toLocaleString("vi-VN")} ${result.payment.currency}`}
      />
      <SummaryRow label="Transaction" value={result.payment.txnRef ?? "N/A"} />
      <SummaryRow
        label="Provider"
        value={formatPaymentMethod(result.payment.provider)}
      />
      <SummaryRow
        label="Method"
        value={formatPaymentMethod(result.payment.paymentMethod)}
      />
      {result.payment.status === "PAID" && (
        <div>
          <dt className="sr-only">Invoice</dt>
          <dd><InvoiceDownload paymentId={result.payment.id} /></dd>
        </div>
      )}
    </dl>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="max-w-[240px] text-right font-semibold">{value}</dd>
    </div>
  );
}

function ReturnShell({
  children,
  eyebrow,
  title,
}: {
  children: ReactNode;
  eyebrow: string;
  title: string;
}) {
  return (
    <article className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {title}
      </h1>
      <div className="mt-4 max-w-3xl">{children}</div>
    </article>
  );
}

function ReturnActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap gap-3">{children}</div>;
}

function ActionLink({
  children,
  href,
  variant = "primary",
}: {
  children: ReactNode;
  href: string;
  variant?: "primary" | "secondary";
}) {
  const variantClass =
    variant === "primary"
      ? "border-primary bg-primary text-primary-foreground hover:bg-primary-focus"
      : "border-border bg-transparent text-primary hover:bg-muted";

  return (
    <Link
      className={[
        "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        variantClass,
      ].join(" ")}
      href={href}
    >
      {children}
    </Link>
  );
}
