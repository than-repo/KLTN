"use client";

import { ArrowLeft, RotateCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useLearnerAssessment } from "../hooks/use-learner-assessment";
import { getAttemptHref } from "../utils/assessment-navigation";
import styles from "./learner-assessment-entry.module.css";
import {
  LatestAssessmentAttempt,
  LearnerAssessmentHistory,
} from "./learner-assessment-history";
import { LearnerAssessmentOverview } from "./learner-assessment-overview";

type LearnerAssessmentEntryProps = {
  accessToken: string;
  courseId: string;
  assessmentId: string;
  courseSlug: string;
  className?: string;
  includeHistory?: boolean;
  onViewResult?: (attemptId: string) => void;
};

export function LearnerAssessmentEntry({
  accessToken,
  assessmentId,
  className,
  courseId,
  courseSlug,
  includeHistory = true,
  onViewResult,
}: LearnerAssessmentEntryProps) {
  const router = useRouter();
  const {
    assessment,
    canFetch,
    error,
    history,
    historyPage,
    isLoading,
    refetch,
    setHistoryPage,
  } = useLearnerAssessment({
    accessToken,
    assessmentId,
    courseId,
    includeHistory,
  });

  function navigateToAttempt(attemptId?: string) {
    router.push(getAttemptHref(courseSlug, assessmentId, attemptId));
  }

  function navigateToResult(attemptId: string) {
    if (onViewResult) {
      onViewResult(attemptId);
      return;
    }

    router.push(
      `${getAttemptHref(courseSlug, assessmentId, attemptId)}/result`,
    );
  }

  return (
    <div className={[styles.entry, className].filter(Boolean).join(" ")}>
      <Link
        className={styles.back}
        href={`/courses/${encodeURIComponent(courseSlug)}/learn`}
      >
        <ArrowLeft aria-hidden="true" size={16} /> Learning path
      </Link>

      {error || !canFetch ? (
        <section className={`${styles.panel} ${styles.loadState}`}>
          <h2 className="text-base font-semibold" role="alert">
            Unable to load assessment
          </h2>
          <p className="text-sm text-muted-foreground">
            {error ?? "Assessment data is unavailable."}
          </p>
          <button
            className={styles.secondaryButton}
            onClick={() => void refetch()}
            type="button"
          >
            <RotateCw aria-hidden="true" size={16} /> Try again
          </button>
        </section>
      ) : assessment ? (
        <>
          <LearnerAssessmentOverview
            assessment={assessment}
            onAttempt={navigateToAttempt}
          />
          {assessment.latestAttempt && (
            <LatestAssessmentAttempt
              attempt={assessment.latestAttempt}
              isFinalizing={assessment.state === "FINALIZING"}
              onViewResult={navigateToResult}
            />
          )}
          {includeHistory && (
            <LearnerAssessmentHistory
              history={history}
              isLoading={isLoading}
              onContinue={navigateToAttempt}
              onPageChange={(offset) => setHistoryPage(historyPage + offset)}
              onViewResult={navigateToResult}
            />
          )}
        </>
      ) : (
        <section
          aria-busy="true"
          className={`${styles.panel} ${styles.loadState}`}
          role="status"
        >
          <span className="sr-only">Loading assessment…</span>
          <div
            aria-hidden="true"
            className="grid gap-4 motion-safe:animate-pulse"
          >
            <div className="size-11 rounded-md bg-muted" />
            <div className="h-8 w-3/4 rounded-md bg-muted" />
            <div className="h-4 w-1/2 rounded-md bg-muted" />
            <div className="mt-2 h-11 w-32 rounded-md bg-muted" />
          </div>
        </section>
      )}
    </div>
  );
}
