"use client";

import { ArrowLeft, RotateCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAttemptResult } from "../hooks/use-attempt-result";
import { getAttemptHref } from "../utils/assessment-navigation";
import { AttemptResultReview } from "./attempt-result-review";
import { AttemptResultSummary } from "./attempt-result-summary";
import styles from "./attempt-result.module.css";
import assessmentStyles from "./learner-assessment-entry.module.css";

type AttemptResultProps = {
  accessToken: string;
  courseId: string;
  assessmentId: string;
  attemptId: string;
  courseSlug: string;
  className?: string;
};

export function ResultSkeleton() {
  return (
    <section
      aria-busy="true"
      className={`${assessmentStyles.panel} ${assessmentStyles.loadState}`}
      role="status"
    >
      <span className="sr-only">Loading quiz result…</span>
      <div aria-hidden="true" className="grid gap-4 motion-safe:animate-pulse">
        <div className="size-11 rounded-md bg-muted" />
        <div className="h-8 w-3/4 rounded-md bg-muted" />
        <div className="h-4 w-1/2 rounded-md bg-muted" />
        <div className="mt-2 h-20 rounded-md bg-muted" />
      </div>
    </section>
  );
}

export function AttemptResult({
  accessToken,
  assessmentId,
  attemptId,
  className,
  courseId,
  courseSlug,
}: AttemptResultProps) {
  const router = useRouter();
  const { error, isLoading, refetch, result } = useAttemptResult({
    accessToken,
    assessmentId,
    attemptId,
    courseId,
  });
  const coursePath = `/courses/${encodeURIComponent(courseSlug)}/learn`;
  const assessmentHref = `${coursePath}?assessment=${encodeURIComponent(assessmentId)}`;
  const returnHref =
    result?.status === "PASSED" || result?.status === "FAILED"
      ? `${coursePath}?fromAttempt=${encodeURIComponent(attemptId)}`
      : coursePath;
  const answers = result?.canReview ? (result.answers ?? []) : [];

  return (
    <div
      className={[assessmentStyles.entry, className].filter(Boolean).join(" ")}
    >
      {result && !isLoading && (
        <a className={styles.skip} href="#answer-review">
          Skip to answer review
        </a>
      )}
      <nav aria-label="Assessment navigation" className={styles.nav}>
        <Link className={assessmentStyles.back} href={assessmentHref}>
          <ArrowLeft aria-hidden="true" className="shrink-0" size={16} /> Back
          to assessment
        </Link>
        <Link className={assessmentStyles.textButton} href={returnHref}>
          Return to learning path
        </Link>
      </nav>

      {isLoading ? (
        <ResultSkeleton />
      ) : error || !result ? (
        <section
          className={`${assessmentStyles.panel} ${assessmentStyles.loadState}`}
        >
          <h2 className="text-base font-semibold" role="alert">
            Unable to load result
          </h2>
          <p className="text-sm text-muted-foreground">
            {error ?? "Result data is unavailable."}
          </p>
          <button
            className={assessmentStyles.secondaryButton}
            onClick={() => void refetch()}
            type="button"
          >
            <RotateCw aria-hidden="true" size={16} /> Try again
          </button>
          <Link
            className={assessmentStyles.textButton}
            href={`/my-courses/certificate/${encodeURIComponent(courseId)}`}
          >
            Check course certificate
          </Link>
        </section>
      ) : (
        <>
          <AttemptResultSummary
            answers={answers}
            onRetake={() =>
              router.push(getAttemptHref(courseSlug, assessmentId))
            }
            result={result}
          />
          <AttemptResultReview answers={answers} canReview={result.canReview} />
        </>
      )}
    </div>
  );
}
