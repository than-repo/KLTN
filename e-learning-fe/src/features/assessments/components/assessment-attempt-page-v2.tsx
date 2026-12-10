"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { CameraPrecheck } from "@/features/proctoring/components/camera-precheck";

import {
  createOrResumeAttempt,
  getLearnerAssessment,
} from "../api/assessment-api";
import { useAssessmentResource } from "../hooks/use-assessment-resource";
import { getAttemptHref, NEW_ATTEMPT_ID } from "../utils/assessment-navigation";
import { AssessmentAttemptPage } from "./assessment-attempt-page";

type AssessmentAttemptPageV2Props = {
  accessToken: string;
  courseId: string;
  assessmentId: string;
  attemptId: string;
  courseSlug: string;
};

export function AssessmentAttemptPageV2(props: AssessmentAttemptPageV2Props) {
  const { accessToken, assessmentId, courseId, courseSlug } = props;
  const request = useMemo(
    () => () => getLearnerAssessment(accessToken, courseId, assessmentId),
    [accessToken, courseId, assessmentId],
  );
  const {
    data: assessment,
    error,
    isLoading,
    refetch,
  } = useAssessmentResource(request, "Unable to load quiz settings.");
  const assessmentHref = `/courses/${courseSlug}/learn?assessment=${encodeURIComponent(assessmentId)}`;

  if (!assessment || isLoading) {
    return (
      <section className="mx-auto max-w-4xl rounded-2xl border border-border bg-card p-6 shadow-sm">
        {isLoading ? (
          <p role="status">Loading quiz settings...</p>
        ) : (
          <>
            <p role="alert">{error ?? "Quiz settings are unavailable."}</p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                className="font-semibold text-primary underline"
                onClick={() => void refetch()}
                type="button"
              >
                Try again
              </button>
              <Link
                className="font-semibold text-primary underline"
                href={assessmentHref}
              >
                Back to assessment
              </Link>
            </div>
          </>
        )}
      </section>
    );
  }

  const requiresCamera = assessment.maxAttempts === 1;
  if (!requiresCamera && props.attemptId !== NEW_ATTEMPT_ID) {
    return <AssessmentAttemptPage key={props.attemptId} {...props} />;
  }

  if (!requiresCamera) {
    return (
      <DirectQuizStart
        key={`${courseId}:${assessmentId}`}
        {...props}
        assessmentHref={assessmentHref}
      />
    );
  }

  return (
    <CameraQuizPreparation
      key={`${courseId}:${assessmentId}`}
      {...props}
      assessmentHref={assessmentHref}
    />
  );
}

function DirectQuizStart({
  assessmentHref,
  ...props
}: AssessmentAttemptPageV2Props & { assessmentHref: string }) {
  const { accessToken, assessmentId, courseId, courseSlug } = props;
  const [attemptId, setAttemptId] = useState<string>();
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const request = useRef<{
    retry: number;
    accessToken: string;
    result: ReturnType<typeof createOrResumeAttempt>;
  } | null>(null);

  useEffect(() => {
    if (
      request.current?.retry !== retry ||
      request.current.accessToken !== accessToken
    ) {
      request.current = {
        retry,
        accessToken,
        result: createOrResumeAttempt(accessToken, courseId, assessmentId),
      };
    }
    let active = true;
    const openingPath = window.location.pathname;
    void request.current.result.then(
      (attempt) => {
        if (!active || window.location.pathname !== openingPath) return;
        window.history.replaceState(
          null,
          "",
          getAttemptHref(courseSlug, assessmentId, attempt.attemptId),
        );
        setAttemptId(attempt.attemptId);
      },
      (failure) => {
        if (!active) return;
        setError(
          failure instanceof Error
            ? failure.message
            : "Unable to start the quiz.",
        );
      },
    );
    return () => {
      active = false;
    };
  }, [accessToken, assessmentId, courseId, courseSlug, retry]);

  if (attemptId)
    return (
      <AssessmentAttemptPage key={attemptId} {...props} attemptId={attemptId} />
    );

  return (
    <section className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-5">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              className="min-h-11 font-semibold text-primary underline"
              type="button"
              onClick={() => {
                setError(undefined);
                setRetry((current) => current + 1);
              }}
            >
              Try again
            </button>
            <Link
              className="inline-flex min-h-11 items-center font-semibold text-primary underline"
              href={assessmentHref}
            >
              Back to assessment
            </Link>
          </div>
        </>
      ) : (
        <p role="status">Opening your quiz…</p>
      )}
    </section>
  );
}

function CameraQuizPreparation({
  assessmentHref,
  ...props
}: AssessmentAttemptPageV2Props & {
  assessmentHref: string;
}) {
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const starting = useRef(false);
  const isNewAttempt = props.attemptId === NEW_ATTEMPT_ID;
  const isTakingQuiz = activeAttemptId !== null;

  async function openQuiz() {
    if (!isCameraReady || starting.current) return;

    if (!isNewAttempt) {
      setActiveAttemptId(props.attemptId);
      return;
    }

    starting.current = true;
    setIsStarting(true);
    setStartError(null);
    const preparationPath = window.location.pathname;
    try {
      const attempt = await createOrResumeAttempt(
        props.accessToken,
        props.courseId,
        props.assessmentId,
      );
      if (window.location.pathname !== preparationPath) return;

      // Keep the ready camera mounted and make reloads resume this attempt.
      window.history.replaceState(
        null,
        "",
        getAttemptHref(props.courseSlug, props.assessmentId, attempt.attemptId),
      );
      setActiveAttemptId(attempt.attemptId);
    } catch (error) {
      setStartError(
        error instanceof Error
          ? error.message
          : "Unable to start the quiz. Try again.",
      );
    } finally {
      starting.current = false;
      setIsStarting(false);
    }
  }

  return (
    <div className={isTakingQuiz ? "space-y-6" : "mx-auto max-w-4xl py-10"}>
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        {isTakingQuiz ? null : (
          <>
            <h1 className="text-2xl font-bold">Quiz preparation</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              {isNewAttempt
                ? "Check your camera first. For a new attempt, the timer starts when you select Start quiz."
                : "Check your camera to reopen your quiz. The timer for an existing attempt continues during this check."}
            </p>
          </>
        )}
        <CameraPrecheck
          locked={isTakingQuiz || isStarting}
          onReadyChange={setIsCameraReady}
        />
        {isTakingQuiz ? null : (
          <>
            {startError ? (
              <p className="mt-4 text-sm text-danger" role="alert">
                {startError}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                className="min-h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!isCameraReady || isStarting}
                onClick={() => void openQuiz()}
                type="button"
              >
                {isStarting
                  ? "Starting quiz..."
                  : isNewAttempt
                    ? "Start quiz"
                    : "Continue to quiz"}
              </button>
              <Link
                className="text-sm font-semibold text-primary underline"
                href={assessmentHref}
              >
                Back to assessment
              </Link>
            </div>
          </>
        )}
      </section>
      {activeAttemptId ? (
        <AssessmentAttemptPage
          key={activeAttemptId}
          {...props}
          attemptId={activeAttemptId}
        />
      ) : null}
    </div>
  );
}
