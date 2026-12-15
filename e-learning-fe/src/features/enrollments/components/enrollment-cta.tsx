"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import type { PublicCourse } from "@/features/courses/types/course";
import { ApiError } from "@/lib/api/client";

import { getCourseEnrollmentStatus } from "../api/enrollment-api";

type EnrollmentCtaProps = {
  course: PublicCourse;
  wishlistAction?: ReactNode;
};

type EnrollmentCheck = {
  accessToken: string;
  courseId: string;
  outcome: "enrolled" | "not-enrolled" | "error";
};

export function EnrollmentCta({ course, wishlistAction }: EnrollmentCtaProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken, status, user } = useAuth();
  const [check, setCheck] = useState<EnrollmentCheck | null>(null);
  const paymentHref = `/courses/${course.slug}/payment`;
  const loginHref = `/auth?next=${encodeURIComponent(paymentHref)}`;
  const shouldCheckEnrollment =
    status === "authenticated" &&
    Boolean(accessToken) &&
    user?.role === "LEARNER";
  const outcome =
    check?.courseId === course.id && check.accessToken === accessToken
      ? check.outcome
      : null;
  const isChecking = shouldCheckEnrollment && !outcome;

  useEffect(() => {
    if (!shouldCheckEnrollment || !accessToken) {
      return;
    }

    let isMounted = true;

    getCourseEnrollmentStatus(course.id, accessToken)
      .then((result) => {
        if (isMounted) {
          setCheck({
            accessToken,
            courseId: course.id,
            outcome: result.enrolled ? "enrolled" : "not-enrolled",
          });
        }
      })
      .catch((statusError) => {
        if (!isMounted) {
          return;
        }

        if (statusError instanceof ApiError && statusError.statusCode === 401) {
          router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
          return;
        }

        setCheck({ accessToken, courseId: course.id, outcome: "error" });
      });

    return () => {
      isMounted = false;
    };
  }, [accessToken, course.id, pathname, router, shouldCheckEnrollment]);

  if (status === "loading" || isChecking) {
    return <CtaShell message="Checking your enrollment..." />;
  }

  if (status === "guest") {
    return (
      <CtaShell message="Sign in to enroll in this course.">
        <Link className={primaryButtonClasses} href={loginHref}>
          Enroll now
        </Link>
      </CtaShell>
    );
  }

  if (user?.role !== "LEARNER") {
    return <CtaShell message="Only learner accounts can enroll in courses." />;
  }

  if (outcome === "enrolled") {
    return (
      <CtaShell message="You are enrolled in this course.">
        <Link
          className={secondaryButtonClasses}
          href={`/courses/${course.slug}/learn`}
        >
          Continue learning
        </Link>
      </CtaShell>
    );
  }

  return (
    <>
      <CtaShell
        message={
          outcome === "error"
            ? "Unable to check enrollment status."
            : course.price && course.price > 0
              ? "Your course is available once the simulated payment is confirmed."
              : null
        }
      >
        <Link className={primaryButtonClasses} href={paymentHref}>
          {course.price && course.price > 0
            ? "Go to payment"
            : "Enroll for free"}
        </Link>
      </CtaShell>
      {outcome === "not-enrolled" && wishlistAction}
    </>
  );
}

const primaryButtonClasses =
  "inline-flex min-h-11 w-full items-center justify-center rounded-full border border-primary bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary-focus";
const secondaryButtonClasses =
  "inline-flex min-h-11 w-full items-center justify-center rounded-full border border-border bg-background px-6 text-base font-semibold text-foreground transition-colors hover:border-primary hover:text-primary";

function CtaShell({
  children,
  message,
}: {
  children?: React.ReactNode;
  message: string | null;
}) {
  return (
    <div className="grid gap-3">
      {message && (
        <p className="text-sm leading-6 text-muted-foreground">{message}</p>
      )}
      {children}
    </div>
  );
}
