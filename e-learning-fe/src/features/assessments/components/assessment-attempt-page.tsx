"use client";

import { formatQuestionType } from "../utils/assessment-labels";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useAssessmentAttempt } from "../hooks/use-assessment-attempt";

import type {
  ActiveAttempt,
  ActiveAttemptQuestion,
} from "../types/assessment";

type AssessmentAttemptPageProps = {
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

function formatDuration(seconds?: number | null) {
  if (seconds === undefined || seconds === null) {
    return "No time limit";
  }

  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function AttemptPageSkeleton() {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="animate-pulse space-y-6">
        <div className="h-5 w-28 rounded bg-muted" />

        <div className="space-y-3">
          <div className="h-8 w-2/3 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-4/5 rounded bg-muted" />
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <div className="h-52 rounded-2xl bg-muted" />
            <div className="h-52 rounded-2xl bg-muted" />
          </div>

          <div className="h-72 rounded-2xl bg-muted" />
        </div>
      </div>
    </section>
  );
}

function AttemptMeta({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function QuestionOption({
  checked,
  disabled,
  label,
  name,
  onChange,
  value,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  name: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-4 text-sm transition",
        checked && "border-primary bg-primary/5",
        disabled && "cursor-not-allowed opacity-70",
      )}
    >
      <input
        checked={checked}
        className="mt-1 h-4 w-4 accent-current"
        disabled={disabled}
        name={name}
        onChange={() => onChange(value)}
        type="radio"
        value={value}
      />

      <span className="whitespace-pre-line break-words leading-6 text-foreground">
        {label}
      </span>
    </label>
  );
}

function QuizQuestionCard({
  answer,
  disabled,
  isSaving,
  onAnswerChange,
  onSave,
  question,
  saveError,
}: {
  answer: string;
  disabled?: boolean;
  isSaving?: boolean;
  onAnswerChange: (answer: string) => void;
  onSave: () => void;
  question: ActiveAttemptQuestion;
  saveError?: string | null;
}) {
  const questionName = `question-${question.questionId}`;

  return (
    <article className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-pill border border-border bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
              Question {question.order + 1}
            </span>

            <span className="rounded-pill border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground">
              {formatQuestionType(question.type)}
            </span>
          </div>

          <div className="mt-4 text-lg font-semibold leading-7 text-foreground">
            <TextContent>{question.questionText}</TextContent>
          </div>
        </div>

        <span className="shrink-0 rounded-pill border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
          {question.points} {question.points === 1 ? "point" : "points"}
        </span>
      </div>

      <div className="mt-5 space-y-3">
        {question.type === "MULTIPLE_CHOICE" ? (
          question.options && question.options.length > 0 ? (
            question.options.map((option) => (
              <QuestionOption
                checked={answer === option}
                disabled={disabled}
                key={option}
                label={option}
                name={questionName}
                onChange={onAnswerChange}
                value={option}
              />
            ))
          ) : (
            <p className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger">
              This question has no options configured.
            </p>
          )
        ) : null}

        {question.type === "TRUE_FALSE" ? (
          <>
            <QuestionOption
              checked={answer.toLowerCase() === "true"}
              disabled={disabled}
              label="True"
              name={questionName}
              onChange={onAnswerChange}
              value="true"
            />

            <QuestionOption
              checked={answer.toLowerCase() === "false"}
              disabled={disabled}
              label="False"
              name={questionName}
              onChange={onAnswerChange}
              value="false"
            />
          </>
        ) : null}

        {question.type === "FILL_IN_THE_BLANK" ? (
          <textarea
            className="min-h-28 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-70"
            disabled={disabled}
            onChange={(event) => onAnswerChange(event.target.value)}
            maxLength={5000}
            placeholder="Type your answer..."
            value={answer}
          />
        ) : null}
      </div>

      {saveError ? (
        <p className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {saveError}
        </p>
      ) : null}

      <div className="mt-5 flex justify-end">
        <button
          className="inline-flex min-h-10 items-center justify-center rounded-pill border border-border bg-background px-4 text-sm font-semibold transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          disabled={disabled || isSaving}
          onClick={onSave}
          type="button"
        >
          {isSaving ? "Saving..." : "Save answer"}
        </button>
      </div>
    </article>
  );
}

function AttemptSidebar({
  activeAttempt,
  answeredCount,
  isSubmitting,
  onSubmit,
  remainingSeconds,
  totalQuestions,
}: {
  activeAttempt: ActiveAttempt;
  answeredCount: number;
  isSubmitting: boolean;
  onSubmit: () => Promise<void>;
  remainingSeconds: number | null;
  totalQuestions: number;
}) {
  const isTimeLow = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <aside className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:sticky lg:top-24">
      <h3 className="text-base font-semibold">Attempt summary</h3>

      <div className="mt-4 space-y-3">
        <AttemptMeta
          label="Attempt"
          value={`#${activeAttempt.attemptNumber}`}
        />

        <AttemptMeta
          label="Started"
          value={formatDateTime(activeAttempt.startedAt)}
        />

        <div
          className={cn(
            "hidden rounded-xl border p-4 lg:block",
            isTimeLow
              ? "border-danger/20 bg-danger/5"
              : "border-border bg-background",
          )}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Time remaining
          </p>

          <p
            className={cn(
              "mt-1 text-lg font-bold",
              isTimeLow ? "text-danger" : "text-foreground",
            )}
          >
            {formatDuration(remainingSeconds)}
          </p>
        </div>

        <AttemptMeta
          label="Answered"
          value={`${answeredCount} / ${totalQuestions}`}
        />

        <AttemptMeta label="Total points" value={activeAttempt.totalPoints} />

        {activeAttempt.passingScore !== null &&
        activeAttempt.passingScore !== undefined ? (
          <AttemptMeta
            label="Passing score (%)"
            value={activeAttempt.passingScore}
          />
        ) : null}
      </div>

      <div className="mt-5 hidden space-y-3 lg:block">
        <button
          className="inline-flex min-h-11 w-full items-center justify-center rounded-pill border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
          onClick={() => void onSubmit()}
          type="button"
        >
          {isSubmitting ? "Submitting..." : "Submit attempt"}
        </button>
      </div>

      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Make sure your answers are saved before submitting. Submitted attempts
        cannot be edited.
      </p>
    </aside>
  );
}
export function AssessmentAttemptPage({
  accessToken,
  assessmentId,
  attemptId,
  className,
  courseId,
  courseSlug,
}: AssessmentAttemptPageProps) {
  const router = useRouter();

  const {
    activeAttempt,
    answers,
    deadline,
    error,
    isLoading,
    loadAttempt,
    saveAnswer,
    saveErrors,
    savingQuestionIds,
    setAnswer,
    status,
    submit,
  } = useAssessmentAttempt({ accessToken, assessmentId, attemptId, courseId });

  const [pageError, setPageError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [countdown, setCountdown] = useState<{
    deadline: number;
    seconds: number;
  } | null>(null);
  const submittingRef = useRef(false);
  const autosaveTimeouts = useRef(new Map<string, number>());
  const remainingSeconds =
    countdown && countdown.deadline === deadline
      ? countdown.seconds
      : (activeAttempt?.remainingSeconds ?? null);

  const resultHref = `/courses/${courseSlug}/learn/assessments/${assessmentId}/attempts/${attemptId}/result`;
  const assessmentHref = `/courses/${courseSlug}/learn?assessment=${encodeURIComponent(assessmentId)}`;
  const isFinalizing =
    !error && (status === "finalizing" || remainingSeconds === 0);

  const sortedQuestions = useMemo(
    () =>
      [...(activeAttempt?.questions ?? [])].sort(
        (first, second) => first.order - second.order,
      ),
    [activeAttempt],
  );
  const answeredCount = sortedQuestions.filter(({ questionId }) =>
    answers[questionId]?.trim(),
  ).length;

  useEffect(() => {
    const scheduled = autosaveTimeouts.current;
    return () => scheduled.forEach((timeout) => window.clearTimeout(timeout));
  }, []);

  useEffect(() => {
    if (deadline === null) return;

    const interval = window.setInterval(() => {
      const seconds = Math.max(
        0,
        Math.ceil((deadline - performance.now()) / 1000),
      );
      setCountdown((current) =>
        current?.deadline === deadline && current.seconds === seconds
          ? current
          : { deadline, seconds },
      );
      if (seconds === 0) window.clearInterval(interval);
    }, 250);

    return () => window.clearInterval(interval);
  }, [deadline]);

  useEffect(() => {
    if (status === "finished") {
      router.replace(resultHref);
      return;
    }
    if (!isFinalizing || isSubmitting) return;

    const controller = new AbortController();
    let timeout: number;
    async function poll() {
      await loadAttempt({ preserveDraft: true, signal: controller.signal });
      if (!controller.signal.aborted) timeout = window.setTimeout(poll, 2000);
    }

    timeout = window.setTimeout(poll, status === "finalizing" ? 2000 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [isFinalizing, isSubmitting, loadAttempt, resultHref, router, status]);

  function cancelAutosave(questionId: string) {
    window.clearTimeout(autosaveTimeouts.current.get(questionId));
    autosaveTimeouts.current.delete(questionId);
  }

  function handleAnswerChange(questionId: string, answer: string) {
    if (submittingRef.current || isFinalizing) return;

    setAnswer(questionId, answer);
    cancelAutosave(questionId);
    const timeout = window.setTimeout(() => {
      autosaveTimeouts.current.delete(questionId);
      if (deadline === null || performance.now() < deadline)
        void saveAnswer(questionId, answer);
    }, 600);
    autosaveTimeouts.current.set(questionId, timeout);
  }

  async function handleSubmit() {
    if (!activeAttempt || submittingRef.current || isFinalizing) return;

    const unansweredCount = sortedQuestions.length - answeredCount;
    if (
      unansweredCount > 0 &&
      !window.confirm(
        `You have ${unansweredCount} unanswered ${unansweredCount === 1 ? "question" : "questions"}. Submit quiz?`,
      )
    ) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setPageError(null);
    autosaveTimeouts.current.forEach((timeout) => window.clearTimeout(timeout));
    autosaveTimeouts.current.clear();

    try {
      const saves = await Promise.all(
        sortedQuestions.map(({ questionId }) =>
          saveAnswer(questionId, answers[questionId] ?? ""),
        ),
      );
      if (saves.some((saved) => !saved)) {
        setPageError(
          "Some answers could not be saved. Check the messages below and submit again.",
        );
        return;
      }

      await submit();
      router.replace(resultHref);
    } catch (error) {
      setPageError(getErrorMessage(error, "Unable to submit quiz. Try again."));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (status === "finished" || isFinalizing) {
    return (
      <section
        className="rounded-2xl border border-border bg-card p-6"
        role="status"
      >
        {status === "finished"
          ? "Opening your result..."
          : "Time is up. Your saved answers are being graded."}
      </section>
    );
  }

  if (isLoading) {
    return <AttemptPageSkeleton />;
  }

  if (error || !activeAttempt) {
    return (
      <section
        className={cn(
          "rounded-2xl border border-danger/20 bg-danger/5 p-6",
          className,
        )}
      >
        <p className="text-sm font-semibold text-danger">
          Unable to load attempt
        </p>

        <p className="mt-2 text-sm text-muted-foreground">
          {error ?? "Attempt data is unavailable."}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="inline-flex min-h-10 items-center justify-center rounded-pill border border-danger/30 bg-background px-4 text-sm font-semibold text-danger transition hover:bg-danger/10"
            onClick={() =>
              void loadAttempt({ preserveDraft: Boolean(activeAttempt) })
            }
            type="button"
          >
            Try again
          </button>

          <button
            className="inline-flex min-h-10 items-center justify-center rounded-pill border border-border bg-background px-4 text-sm font-semibold transition hover:border-primary hover:text-primary"
            onClick={() => router.push(assessmentHref)}
            type="button"
          >
            Back to assessment
          </button>
        </div>
      </section>
    );
  }

  const isLocked = activeAttempt.status !== "IN_PROGRESS" || isSubmitting;

  return (
    <section className={cn("space-y-6 pb-24 lg:pb-0", className)}>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-pill border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
                Quiz
              </span>

              <span className="rounded-pill border border-border bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                Attempt #{activeAttempt.attemptNumber}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold leading-tight text-foreground">
              {activeAttempt.assessmentTitle}
            </h1>

            <TextContent className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
              {activeAttempt.assessmentDescription}
            </TextContent>
          </div>

          <button
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-pill border border-border bg-background px-4 text-sm font-semibold transition hover:border-primary hover:text-primary"
            onClick={() => router.push(assessmentHref)}
            type="button"
          >
            Back to assessment
          </button>
        </div>

        {pageError ? (
          <p className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            {pageError}
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          {sortedQuestions.map((question) => (
            <QuizQuestionCard
              answer={answers[question.questionId] ?? ""}
              disabled={isLocked}
              isSaving={savingQuestionIds[question.questionId]}
              key={question.questionId}
              onAnswerChange={(answer) =>
                handleAnswerChange(question.questionId, answer)
              }
              onSave={() => {
                cancelAutosave(question.questionId);
                void saveAnswer(
                  question.questionId,
                  answers[question.questionId] ?? "",
                  true,
                );
              }}
              question={question}
              saveError={saveErrors[question.questionId]}
            />
          ))}
        </div>

        <AttemptSidebar
          activeAttempt={activeAttempt}
          answeredCount={answeredCount}
          isSubmitting={isSubmitting}
          onSubmit={() => handleSubmit()}
          remainingSeconds={remainingSeconds}
          totalQuestions={sortedQuestions.length}
        />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-card px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg lg:hidden">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            Time remaining
          </p>
          <p
            className={cn(
              "font-bold tabular-nums",
              remainingSeconds !== null &&
                remainingSeconds <= 300 &&
                "text-danger",
            )}
            role="timer"
          >
            {formatDuration(remainingSeconds)}
          </p>
          <p className="text-xs text-muted-foreground">
            {answeredCount} / {sortedQuestions.length} answered
          </p>
        </div>
        <button
          className="min-h-11 rounded-pill bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          disabled={isSubmitting}
          onClick={() => void handleSubmit()}
          type="button"
        >
          {isSubmitting ? "Submitting..." : "Submit attempt"}
        </button>
      </div>
    </section>
  );
}
