"use client";

import { ArrowLeft, Check, Minus, X } from "lucide-react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAttemptResult } from "../hooks/use-attempt-result";
import { getAttemptHref } from "../utils/assessment-navigation";
import styles from "./assessment-workspace.module.css";

import type {
  AssessmentAttemptResultAnswer,
  AssessmentAttemptStatus,
} from "../types/assessment";

type AttemptResultProps = {
  accessToken: string;
  courseId: string;
  assessmentId: string;
  attemptId: string;
  courseSlug: string;
  className?: string;
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function TextContent({
  children,
  className,
}: {
  children?: string | null;
  className?: string;
}) {
  if (!children) {
    return null;
  }

  return (
    <p className={cn("whitespace-pre-line break-words", className)}>
      {children}
    </p>
  );
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(status: AssessmentAttemptStatus) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getAttemptStatusClasses(
  status: AssessmentAttemptStatus,
  passed: boolean | null,
) {
  if (passed || status === "PASSED") {
    return "bg-emerald-50 text-emerald-800";
  }

  if (status === "FAILED") {
    return "border-danger/20 bg-danger/5 text-danger";
  }

  if (status === "IN_PROGRESS") {
    return "border-primary/20 bg-primary/5 text-primary";
  }

  return "border-border bg-muted text-muted-foreground";
}

function getScoreLabel(score?: number | null, maxScore?: number | null) {
  if (score === undefined || score === null) {
    return "Score unavailable";
  }

  if (maxScore === undefined || maxScore === null) {
    return String(score);
  }

  return `${score} / ${maxScore}`;
}

function getScorePercent(score?: number | null, maxScore?: number | null) {
  if (
    score === undefined ||
    score === null ||
    maxScore === undefined ||
    maxScore === null ||
    maxScore <= 0
  ) {
    return null;
  }

  return Math.round((score / maxScore) * 100);
}

function ResultSkeleton() {
  return (
    <section
      aria-label="Loading quiz result"
      aria-busy="true"
      className="mt-6 rounded-xl border border-border bg-card p-6"
    >
      <div className="animate-pulse space-y-6">
        <div className="h-5 w-24 rounded bg-muted" />

        <div className="space-y-3">
          <div className="h-8 w-2/3 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-4/5 rounded bg-muted" />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="h-24 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
        </div>

        <div className="h-56 rounded-2xl bg-muted" />
      </div>
    </section>
  );
}

function ResultAnswer({
  answer,
  index,
}: {
  answer: AssessmentAttemptResultAnswer;
  index: number;
}) {
  const status =
    answer.isCorrect === true
      ? {
          label: "Correct",
          icon: Check,
          color: "bg-emerald-50 text-emerald-800",
        }
      : answer.isCorrect === false
        ? { label: "Incorrect", icon: X, color: "bg-danger/5 text-danger" }
        : {
            label: answer.pointsEarned == null ? "Not graded" : "Scored",
            icon: Minus,
            color: "bg-muted text-muted-foreground",
          };
  const StatusIcon = status.icon;

  return (
    <li className="card min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm">
        <p className="font-semibold text-primary">Question {index + 1}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
              status.color,
            )}
          >
            <StatusIcon aria-hidden="true" size={14} />
            {status.label}
          </span>
          <span className="font-medium text-muted-foreground tabular-nums">
            {answer.pointsEarned == null
              ? "—"
              : getScoreLabel(answer.pointsEarned, answer.points)}{" "}
            <span
              className={answer.pointsEarned == null ? "sr-only" : undefined}
            >
              {answer.pointsEarned == null ? "Score unavailable" : "pts"}
            </span>
          </span>
        </div>
      </div>

      <TextContent className="mt-2 text-lg font-semibold leading-snug text-foreground">
        {answer.questionText}
      </TextContent>

      <dl
        className={cn(
          "mt-3 grid gap-2",
          answer.correctAnswer && "sm:grid-cols-2",
        )}
      >
        <div className="min-w-0 rounded-lg bg-background p-3">
          <dt className="text-sm font-semibold text-muted-foreground">
            Your answer
          </dt>
          <dd className="mt-1 whitespace-pre-line break-words text-base leading-6">
            {answer.learnerAnswer || "No answer submitted."}
          </dd>
        </div>
        {answer.correctAnswer ? (
          <div className="min-w-0 rounded-lg bg-emerald-50 p-3">
            <dt className="text-sm font-semibold text-emerald-800">
              Correct answer
            </dt>
            <dd className="mt-1 whitespace-pre-line break-words text-base leading-6">
              {answer.correctAnswer}
            </dd>
          </div>
        ) : null}
      </dl>

      {answer.explanation ? (
        <div className="mt-3 border-l-2 border-border pl-3">
          <p className="text-sm font-semibold text-muted-foreground">
            Explanation
          </p>
          <TextContent className="mt-1 text-base leading-6">
            {answer.explanation}
          </TextContent>
        </div>
      ) : null}
    </li>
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
  const assessmentEntryHref = `/courses/${courseSlug}/learn?assessment=${encodeURIComponent(
    assessmentId,
  )}`;
  const router = useRouter();

  const { error, isLoading, refetch, result } = useAttemptResult({
    accessToken,
    assessmentId,
    attemptId,
    courseId,
  });

  function navigateBackToAssessment() {
    router.push(assessmentEntryHref);
  }

  if (isLoading) {
    return <ResultSkeleton />;
  }

  if (error || !result) {
    return (
      <section
        className={cn(
          "mt-6 rounded-xl border border-danger/20 bg-danger/5 p-6",
          className,
        )}
      >
        <p className="text-sm font-semibold text-danger">
          Unable to load result
        </p>

        <p className="mt-2 text-sm text-muted-foreground">
          {error ?? "Result data is unavailable."}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-pill border border-danger/30 bg-background px-4 text-sm font-semibold text-danger transition hover:bg-danger/10"
            onClick={() => void refetch()}
            type="button"
          >
            Try again
          </button>

          <button
            className="inline-flex min-h-11 items-center justify-center rounded-pill border border-border bg-background px-4 text-sm font-semibold transition hover:border-primary hover:text-primary"
            onClick={navigateBackToAssessment}
            type="button"
          >
            Back to assessment
          </button>
        </div>
      </section>
    );
  }

  const scorePercent = getScorePercent(result.score, result.maxScore);
  const score = getScoreLabel(result.score, result.maxScore);
  const reviewAnswers = result.canReview ? (result.answers ?? []) : [];
  const correct = reviewAnswers.filter(
    ({ isCorrect }) => isCorrect === true,
  ).length;
  const incorrect = reviewAnswers.filter(
    ({ isCorrect }) => isCorrect === false,
  ).length;
  const unclassified = reviewAnswers.length - correct - incorrect;

  return (
    <div className={cn("hero-text pb-10", className)}>
      <header className={styles.heading}>
        <a
          className="sr-only z-30 rounded-md bg-card px-4 py-3 font-semibold text-primary focus:not-sr-only focus:absolute focus:top-2 focus:outline-2 focus:outline-ring"
          href="#answer-review"
        >
          Skip to answer review
        </a>
        <button
          className="inline-flex min-h-11 items-center gap-2 rounded-md pr-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          onClick={navigateBackToAssessment}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to assessment
        </button>
        <Link
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          href={`/courses/${courseSlug}/learn${result.status === "PASSED" || result.status === "FAILED" ? `?fromAttempt=${encodeURIComponent(attemptId)}` : ""}`}
        >
          Return to learning path
        </Link>
        <p className="mt-2 text-sm font-medium text-muted-foreground">
          Quiz result · Attempt {result.attemptNumber}
        </p>
        <h1 className="mt-1 break-words text-3xl font-semibold leading-tight sm:text-4xl">
          {result.assessmentTitle}
        </h1>
      </header>

      <div className="grid gap-6 sm:gap-8">
        <section aria-label="Quiz score">
          <div className="rounded-xl border border-border bg-muted p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-muted-foreground">
                Score
              </p>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-semibold",
                  getAttemptStatusClasses(result.status, result.passed),
                )}
              >
                {result.passed ? "Passed" : formatStatus(result.status)}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p
                className={cn(
                  "font-semibold leading-tight text-primary tabular-nums",
                  result.score == null ? "text-xl" : "text-3xl sm:text-4xl",
                )}
              >
                {score}
              </p>
              {scorePercent !== null ? (
                <p className="text-lg font-medium text-muted-foreground tabular-nums">
                  {scorePercent}%
                </p>
              ) : null}
            </div>

            {reviewAnswers.length > 0 ? (
              <dl
                aria-label="Answer breakdown"
                className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3 text-sm tabular-nums"
              >
                <div className="flex items-baseline gap-1.5 text-emerald-800">
                  <dt className="order-1">Correct</dt>
                  <dd className="font-bold">{correct}</dd>
                </div>
                <div className="flex items-baseline gap-1.5 text-danger">
                  <dt className="order-1">Incorrect</dt>
                  <dd className="font-bold">{incorrect}</dd>
                </div>
                {unclassified > 0 ? (
                  <div className="flex items-baseline gap-1.5 text-muted-foreground">
                    <dt className="order-1">No right/wrong mark</dt>
                    <dd className="font-bold">{unclassified}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {result.canRetake ? (
              <button
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
                onClick={() =>
                  router.push(getAttemptHref(courseSlug, assessmentId))
                }
                type="button"
              >
                Retake quiz
              </button>
            ) : null}

            <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <dt className="font-semibold">Started</dt>
                <dd>{formatDateTime(result.startedAt)}</dd>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <dt className="font-semibold">Submitted</dt>
                <dd>{formatDateTime(result.submittedAt)}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section
          aria-labelledby="answer-review-heading"
          className="min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          id="answer-review"
          tabIndex={-1}
        >
          <h2
            className="mb-3 text-xl font-semibold sm:mb-4"
            id="answer-review-heading"
          >
            Answer review
          </h2>
          {reviewAnswers.length > 0 ? (
            <ol className="grid gap-3 sm:gap-4" role="list">
              {reviewAnswers.map((answer, index) => (
                <ResultAnswer
                  answer={answer}
                  index={index}
                  key={answer.questionId}
                />
              ))}
            </ol>
          ) : (
            <p className="rounded-xl border border-border bg-card p-4 text-base leading-6">
              {result.canReview
                ? "This attempt only includes a score summary."
                : "Answer review is unavailable under this quiz’s review settings."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
