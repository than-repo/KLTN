"use client";

import { ArrowLeft, Clock3 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useAssessmentAttempt } from "../hooks/use-assessment-attempt";

import type { ActiveAttemptQuestion } from "../types/assessment";
import styles from "./assessment-workspace.module.css";
import { QuizTestFill } from "./quiz-test-fill";
import { QuizQuestionNavigator } from "./quiz-question-navigator";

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

function formatDuration(seconds: number) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function AttemptPageSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading questions"
      className="rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="animate-pulse space-y-6">
        <div className="h-5 w-28 rounded bg-muted" />

        <div className="space-y-3">
          <div className="h-8 w-2/3 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-4/5 rounded bg-muted" />
        </div>

        <div className="grid gap-4">
          <div className="h-14 rounded-lg bg-muted" />
          <div className="h-52 rounded-lg bg-muted" />
          <div className="h-52 rounded-lg bg-muted" />
        </div>
      </div>
    </section>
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
        "flex min-h-13 cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-base transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
        checked
          ? "border-primary bg-primary/10"
          : "border-border bg-background hover:border-primary/60",
        disabled && "cursor-not-allowed opacity-70",
      )}
    >
      <input
        checked={checked}
        className="mt-0.5 size-5 shrink-0 scroll-mt-28 accent-primary"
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
  const promptId = `${questionName}-prompt`;

  return (
    <article
      aria-labelledby={promptId}
      className="card min-w-0 scroll-mt-28 rounded-xl border border-border bg-card p-4 target:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-6"
      id={questionName}
      tabIndex={-1}
    >
      <fieldset className="min-w-0">
        <legend className="w-full">
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-semibold text-primary">
              Question {question.order + 1}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {question.points} {question.points === 1 ? "point" : "points"}
            </span>
          </span>
          <span
            className="mt-2 block whitespace-pre-line break-words text-lg font-semibold leading-snug text-foreground"
            id={promptId}
          >
            {question.questionText}
          </span>
        </legend>

        <div className="mt-4 grid gap-2">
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
              aria-labelledby={promptId}
              className="min-h-28 w-full scroll-mt-28 rounded-xl border border-border bg-background px-4 py-3 text-base outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={disabled}
              onChange={(event) => onAnswerChange(event.target.value)}
              maxLength={5000}
              placeholder="Type your answer..."
              value={answer}
            />
          ) : null}
        </div>
      </fieldset>

      {saveError ? (
        <p className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {saveError}
        </p>
      ) : null}

      <div className="mt-3 flex justify-end">
        <button
          className="inline-flex min-h-11 scroll-mt-28 items-center justify-center rounded-md px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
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
  const submitDialog = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const dialogDescriptionId = useId();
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
  const answeredQuestionIds = useMemo(
    () =>
      new Set(
        sortedQuestions
          .filter(({ questionId }) => answers[questionId]?.trim())
          .map(({ questionId }) => questionId),
      ),
    [answers, sortedQuestions],
  );
  const answeredCount = answeredQuestionIds.size;
  const unansweredCount = sortedQuestions.length - answeredCount;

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

  function requestSubmit() {
    if (!activeAttempt || submittingRef.current || isFinalizing) return;

    if (unansweredCount > 0) {
      submitDialog.current?.showModal();
    } else {
      void handleSubmit();
    }
  }

  async function handleSubmit() {
    if (
      !activeAttempt ||
      submittingRef.current ||
      isFinalizing ||
      (deadline !== null && performance.now() >= deadline)
    )
      return;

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

  const isTimeLow = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <div className={cn("hero-text pb-10", className)}>
      <header className={styles.heading}>
        <a
          className="sr-only z-30 rounded-md bg-card px-4 py-3 font-semibold text-primary focus:not-sr-only focus:absolute focus:top-2 focus:outline-2 focus:outline-ring"
          href="#quiz-questions"
        >
          Skip to quiz questions
        </a>
        <button
          className="inline-flex min-h-11 items-center gap-2 rounded-md pr-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() => router.push(assessmentHref)}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to assessment
        </button>
        <p className="mt-2 text-sm font-medium text-muted-foreground">
          Attempt {activeAttempt.attemptNumber}
        </p>
        <h1 className="mt-1 break-words text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
          {activeAttempt.assessmentTitle}
        </h1>
        <TextContent className="mt-2 text-base leading-relaxed text-foreground">
          {activeAttempt.assessmentDescription}
        </TextContent>
      </header>

      {process.env.NODE_ENV === "development" && !isLocked && !isFinalizing && (
        <QuizTestFill
          questions={sortedQuestions}
          currentAnswers={answers}
          onAnswer={handleAnswerChange}
        />
      )}

      <div
        className={cn(
          "grid gap-4",
          sortedQuestions.length > 0 && "lg:grid-cols-[minmax(0,1fr)_16rem]",
        )}
      >
        <aside
          className={cn(styles.status, "lg:col-span-full")}
          aria-label="Quiz progress"
        >
          <div className="rounded-xl border border-border bg-muted px-3 py-2.5 sm:px-5">
            <div className="flex items-center justify-between gap-x-2 gap-y-2 max-[359px]:flex-wrap sm:gap-x-5">
              <div className="flex shrink-0 items-center gap-2">
                <Clock3
                  aria-hidden="true"
                  className="hidden text-primary sm:block"
                  size={20}
                />
                {remainingSeconds === null ? (
                  <p className="text-sm font-semibold">Untimed quiz</p>
                ) : (
                  <div>
                    <p
                      className="text-xs font-medium text-muted-foreground"
                      id="time-remaining"
                    >
                      Time remaining
                    </p>
                    <p
                      aria-labelledby="time-remaining"
                      className={cn(
                        "text-2xl leading-none font-semibold tabular-nums sm:text-3xl",
                        isTimeLow && "text-danger",
                      )}
                      role="timer"
                    >
                      {formatDuration(remainingSeconds)}
                    </p>
                  </div>
                )}
              </div>
              <div className="min-w-0 sm:mr-auto">
                <p
                  aria-live="polite"
                  className="text-xs leading-tight text-muted-foreground sm:text-sm"
                >
                  <strong className="block text-sm text-foreground sm:inline sm:text-base">
                    {answeredCount} of {sortedQuestions.length}
                  </strong>{" "}
                  answered
                </p>
                {sortedQuestions.length > 0 ? (
                  <>
                    <progress
                      aria-label="Questions answered"
                      className="mt-1 hidden h-1.5 w-full appearance-none overflow-hidden rounded-full bg-card [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-card [&::-webkit-progress-value]:bg-primary sm:block"
                      max={sortedQuestions.length}
                      value={answeredCount}
                    />
                    <a
                      className="mt-1 inline-block rounded-sm text-xs font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
                      href="#quiz-question-navigator"
                    >
                      Jump to question
                    </a>
                  </>
                ) : null}
              </div>
              <button
                className="min-h-11 shrink-0 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60 sm:px-5"
                disabled={isLocked}
                onClick={requestSubmit}
                type="button"
              >
                {isSubmitting ? "Submitting…" : "Submit quiz"}
              </button>
            </div>
            {pageError ? (
              <p
                className="mt-2 rounded-lg border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger"
                role="alert"
              >
                {pageError}
              </p>
            ) : null}
          </div>
        </aside>

        {sortedQuestions.length > 0 && (
          <QuizQuestionNavigator
            answeredQuestionIds={answeredQuestionIds}
            questions={sortedQuestions}
          />
        )}

        <section
          aria-label="Quiz questions"
          className="grid min-w-0 scroll-mt-28 gap-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:col-start-1 lg:row-start-2"
          id="quiz-questions"
          tabIndex={-1}
        >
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
        </section>
      </div>
      <dialog
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescriptionId}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-black/50"
        ref={submitDialog}
      >
        <h2 className="text-lg font-semibold" id={dialogTitleId}>
          Submit quiz?
        </h2>
        <p
          className="mt-2 text-sm text-muted-foreground"
          id={dialogDescriptionId}
        >
          You have {unansweredCount} unanswered{" "}
          {unansweredCount === 1 ? "question" : "questions"}.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            onClick={() => submitDialog.current?.close()}
            type="button"
          >
            Keep answering
          </button>
          <button
            className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-primary"
            onClick={() => {
              submitDialog.current?.close();
              void handleSubmit();
            }}
            type="button"
          >
            Submit quiz
          </button>
        </div>
      </dialog>
    </div>
  );
}
