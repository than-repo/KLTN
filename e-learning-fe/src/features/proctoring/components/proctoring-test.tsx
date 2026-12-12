"use client";

import { useState } from "react";
import { UtilityPageShell } from "@/components/layout/utility-page-shell";
import { useProctoringWebSocket } from "@/features/proctoring/hooks/use-proctoring-websocket";
import { CameraPrecheck } from "@/features/proctoring/components/camera-precheck";
import { useCameraFrameStream } from "@/features/proctoring/hooks/use-camera-frame-stream";
import { FaceVerifierTest } from "@/features/proctoring/components/face-verifier-test";

type TestStage = "precheck" | "quiz";

const MOCK_SESSION = {
  studentId: "student-test-001",
  assessmentId: "assessment-test-001",
  attemptId: "attempt-test-001",
};

const monitorButton =
  "min-h-11 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export function ProctoringTest() {
  const [stage, setStage] = useState<TestStage>("precheck");
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [faceMonitorEnabled, setFaceMonitorEnabled] = useState(false);

  const [faceVerifierOpen, setFaceVerifierOpen] = useState(false);
  const isQuizStarted = stage === "quiz";

  const {
    connect: connectProctoring,
    disconnect: disconnectProctoring,
    lastMessage,
    sendBinary,
    sendMessage,
    status: proctoringStatus,
  } = useProctoringWebSocket();

  const { framesSent, fps } = useCameraFrameStream({
    stream: cameraStream,
    enabled: isQuizStarted && proctoringStatus === "connected",
    sendFrame: sendBinary,
  });

  const handleStartQuiz = () => {
    if (!isCameraReady) {
      return;
    }

    connectProctoring(MOCK_SESSION);
    setStage("quiz");
  };
  const handleToggleFaceMonitor = () => {
    if (proctoringStatus !== "connected") {
      return;
    }

    if (faceMonitorEnabled) {
      sendMessage({
        type: "stop_face_monitor",
      });

      setFaceMonitorEnabled(false);
      return;
    }

    sendMessage({
      type: "start_face_monitor",
    });

    setFaceMonitorEnabled(true);
  };

  const handleTestFaceVerifier = () => {
    if (proctoringStatus !== "connected") {
      return;
    }

    sendMessage({
      type: "verify_face",
    });
  };

  const handleDisconnectPython = () => {
    setFaceMonitorEnabled(false);
    setFaceVerifierOpen(false);

    disconnectProctoring();
  };
  return (
    <UtilityPageShell>
      <header className="mb-5 border-b border-border pb-4">
        <h1 className="text-3xl font-semibold tracking-tight" id="page-title">
          Proctoring test
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground sm:text-base">
          {isQuizStarted
            ? "The mock quiz is running. Keep camera monitoring active."
            : "Check camera access before starting the mock quiz."}
        </p>
      </header>

      <div
        className={`grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] ${isQuizStarted ? "items-start" : ""}`}
      >
        <div className="grid min-w-0 gap-4">
          <section className="flex flex-col rounded-xl border border-border bg-card">
            <CameraPrecheck
              className="p-4 sm:p-5"
              locked={isQuizStarted}
              onReadyChange={setIsCameraReady}
              onStreamChange={setCameraStream}
            />
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
              <p className="text-sm text-muted-foreground">
                Camera stream{" "}
                <strong className="font-semibold text-foreground">
                  {cameraStream ? "available" : "unavailable"}
                </strong>
              </p>
              {!isQuizStarted && (
                <button
                  className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!isCameraReady}
                  onClick={handleStartQuiz}
                  type="button"
                >
                  Start mock quiz
                </button>
              )}
            </div>
          </section>

          {isQuizStarted && (
            <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
              <h2 className="text-base font-semibold">Session monitoring</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground">Python server</dt>
                  <dd className="mt-1 font-semibold capitalize">
                    {proctoringStatus}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Frame streaming</dt>
                  <dd className="mt-1 font-semibold">
                    {isQuizStarted && proctoringStatus === "connected"
                      ? `${fps} FPS`
                      : "Stopped"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Frames sent</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {framesSent}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleToggleFaceMonitor}
                  disabled={proctoringStatus !== "connected"}
                  className={monitorButton}
                >
                  {faceMonitorEnabled
                    ? "Stop face monitor"
                    : "Test face monitor"}
                </button>
                <button
                  type="button"
                  onClick={() => setFaceVerifierOpen(true)}
                  disabled={proctoringStatus !== "connected"}
                  className={monitorButton}
                >
                  Test face verifier
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectPython}
                  disabled={proctoringStatus === "disconnected"}
                  className={monitorButton}
                >
                  Disconnect Python
                </button>
              </div>

              {lastMessage && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">
                    Latest server message
                  </h3>
                  <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-muted p-3 text-xs break-all whitespace-pre-wrap">
                    {JSON.stringify(lastMessage, null, 2)}
                  </pre>
                </div>
              )}

              {faceVerifierOpen && (
                <FaceVerifierTest
                  stream={cameraStream}
                  onVerify={handleTestFaceVerifier}
                  onClose={() => setFaceVerifierOpen(false)}
                />
              )}
            </section>
          )}
        </div>

        <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Mock session</h2>
          <dl className="mt-2 divide-y divide-border text-sm">
            <div className="grid gap-1 py-2.5">
              <dt className="text-muted-foreground">Student</dt>
              <dd className="font-mono text-xs break-all">
                {MOCK_SESSION.studentId}
              </dd>
            </div>
            <div className="grid gap-1 py-2.5">
              <dt className="text-muted-foreground">Assessment</dt>
              <dd className="font-mono text-xs break-all">
                {MOCK_SESSION.assessmentId}
              </dd>
            </div>
            <div className="grid gap-1 pt-2.5">
              <dt className="text-muted-foreground">Attempt</dt>
              <dd className="font-mono text-xs break-all">
                {MOCK_SESSION.attemptId}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </UtilityPageShell>
  );
}
