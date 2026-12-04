"use client";

import { useState } from "react";

import { CameraPrecheck } from "@/features/proctoring/components/camera-precheck";

import { AssessmentAttemptPage } from "./assessment-attempt-page";

type AssessmentAttemptPageV2Props = {
  accessToken: string;
  courseId: string;
  assessmentId: string;
  attemptId: string;
  courseSlug: string;
};

export function AssessmentAttemptPageV2(props: AssessmentAttemptPageV2Props) {
  const [isTakingQuiz, setIsTakingQuiz] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);

  return (
    <div className={isTakingQuiz ? "space-y-6" : "mx-auto max-w-4xl py-10"}>
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        {isTakingQuiz ? null : (
          <>
            <h1 className="text-2xl font-bold">Quiz preparation</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Enable your camera to open the quiz. Any time limit applies from
              the time your attempt was created.
            </p>
          </>
        )}
        <CameraPrecheck
          locked={isTakingQuiz}
          onReadyChange={setIsCameraReady}
        />
        {isTakingQuiz ? null : (
          <button
            className="mt-6 min-h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!isCameraReady}
            onClick={() => setIsTakingQuiz(true)}
            type="button"
          >
            Continue to quiz
          </button>
        )}
      </section>
      {isTakingQuiz ? (
        <AssessmentAttemptPage key={props.attemptId} {...props} />
      ) : null}
    </div>
  );
}
