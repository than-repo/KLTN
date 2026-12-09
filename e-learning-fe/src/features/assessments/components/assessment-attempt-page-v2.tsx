"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { CameraPrecheck } from "@/features/proctoring/components/camera-precheck";

import { createOrResumeAttempt } from "../api/assessment-api";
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
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const starting = useRef(false);
  const isNewAttempt = props.attemptId === NEW_ATTEMPT_ID;
  const isTakingQuiz = activeAttemptId !== null;
  const assessmentHref = `/courses/${props.courseSlug}/learn?assessment=${encodeURIComponent(props.assessmentId)}`;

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
