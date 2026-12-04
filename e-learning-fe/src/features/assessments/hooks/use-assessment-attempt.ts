"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api/client";

import {
  getActiveAttempt,
  saveAttemptAnswer,
  submitAttempt,
} from "../api/assessment-api";
import type {
  ActiveAttempt,
  ActiveAttemptSavedAnswer,
} from "../types/assessment";

type AttemptContext = {
  accessToken: string;
  courseId: string;
  assessmentId: string;
  attemptId: string;
};

type AttemptStatus = "active" | "finalizing" | "finished";

function apiErrorCode(error: unknown) {
  if (!(error instanceof ApiError) || error.statusCode !== 409) return null;

  const details = error.details;
  return typeof details === "object" && details !== null && "error" in details
    ? details.error
    : null;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function useAssessmentAttempt({
  accessToken,
  courseId,
  assessmentId,
  attemptId,
}: AttemptContext) {
  const [activeAttempt, setActiveAttempt] = useState<ActiveAttempt | null>(
    null,
  );
  const [status, setStatus] = useState<AttemptStatus>("active");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saveErrors, setSaveErrors] = useState<Record<string, string | null>>(
    {},
  );
  const [savingQuestionIds, setSavingQuestionIds] = useState<
    Record<string, boolean>
  >({});
  const [isLoading, setIsLoading] = useState(true);

  const savedAnswers = useRef(new Map<string, ActiveAttemptSavedAnswer>());
  const pendingSaves = useRef(new Map<string, Promise<boolean>>());
  const conflicts = useRef(new Set<string>());

  const fetchAttempt = useCallback(
    () => getActiveAttempt(accessToken, courseId, assessmentId, attemptId),
    [accessToken, assessmentId, attemptId, courseId],
  );

  const loadAttempt = useCallback(
    async ({
      preserveDraft = false,
      signal,
    }: {
      preserveDraft?: boolean;
      signal?: AbortSignal;
    } = {}) => {
      try {
        const attempt = await fetchAttempt();
        if (signal?.aborted) return;

        const remainingMs = attempt.expiresAt
          ? Date.parse(attempt.expiresAt) - Date.parse(attempt.serverNow)
          : attempt.remainingSeconds == null
            ? null
            : attempt.remainingSeconds * 1000;
        setDeadline(
          remainingMs === null ? null : performance.now() + remainingMs,
        );
        setActiveAttempt(attempt);
        setStatus("active");
        setError(null);

        if (!preserveDraft) {
          savedAnswers.current = new Map(
            attempt.savedAnswers.map((answer) => [answer.questionId, answer]),
          );
          conflicts.current.clear();
          setSaveErrors({});
          setAnswers(
            Object.fromEntries(
              attempt.savedAnswers.map(({ questionId, answer }) => [
                questionId,
                answer ?? "",
              ]),
            ),
          );
        }
      } catch (error) {
        if (signal?.aborted) return;

        switch (apiErrorCode(error)) {
          case "ATTEMPT_FINALIZING":
            setError(null);
            setStatus("finalizing");
            break;
          case "ATTEMPT_NOT_ACTIVE":
            setError(null);
            setStatus("finished");
            break;
          default:
            setError(getErrorMessage(error, "Unable to load quiz attempt."));
        }
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [fetchAttempt],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted)
        void loadAttempt({ signal: controller.signal });
    });
    return () => controller.abort();
  }, [loadAttempt]);

  function setAnswer(questionId: string, answer: string) {
    setAnswers((current) => ({ ...current, [questionId]: answer }));

    if (!conflicts.current.has(questionId)) {
      setSaveErrors((current) => ({ ...current, [questionId]: null }));
    }
  }

  function saveAnswer(
    questionId: string,
    draft: string,
    retryConflict = false,
  ) {
    const answer = draft.trim();
    const existingQueue = pendingSaves.current.get(questionId);
    const save = (existingQueue ?? Promise.resolve()).then(async () => {
      const saved = savedAnswers.current.get(questionId);
      const setSaveError = (message: string | null) => {
        setSaveErrors((current) => ({ ...current, [questionId]: message }));
      };

      if (!retryConflict && conflicts.current.has(questionId)) return false;

      if (answer === (saved?.answer ?? "")) {
        conflicts.current.delete(questionId);
        setSaveError(null);
        return true;
      }

      if (!answer) {
        setSaveError(
          "Enter a new answer or restore your saved answer before submitting.",
        );
        return false;
      }

      try {
        const response = await saveAttemptAnswer(
          accessToken,
          courseId,
          assessmentId,
          attemptId,
          questionId,
          { answer, expectedSavedAt: saved?.savedAt ?? null },
        );
        savedAnswers.current.set(questionId, {
          questionId,
          answer,
          savedAt: response.savedAt,
        });
        conflicts.current.delete(questionId);
        setSaveError(null);
        return true;
      } catch (error) {
        let message = getErrorMessage(error, "Unable to save answer.");

        if (apiErrorCode(error) === "ANSWER_VERSION_CONFLICT") {
          try {
            const latest = (await fetchAttempt()).savedAnswers.find(
              (answer) => answer.questionId === questionId,
            );
            if (latest) savedAnswers.current.set(questionId, latest);
            else savedAnswers.current.delete(questionId);

            if (latest?.answer === answer) {
              conflicts.current.delete(questionId);
              setSaveError(null);
              return true;
            }

            conflicts.current.add(questionId);
            message = latest?.answer
              ? `Saved in another session: ${latest.answer}. Select Save answer to keep your current answer.`
              : "The saved answer changed in another session. Select Save answer to keep your current answer.";
          } catch {
            message =
              "The saved answer changed. Try saving again to reload its current version.";
          }
        }

        setSaveError(message);
        return false;
      }
    });

    pendingSaves.current.set(questionId, save);
    setSavingQuestionIds((current) => ({ ...current, [questionId]: true }));
    void save.then(() => {
      if (pendingSaves.current.get(questionId) === save) {
        pendingSaves.current.delete(questionId);
        setSavingQuestionIds((current) => ({
          ...current,
          [questionId]: false,
        }));
      }
    });

    return save;
  }

  return {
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
    submit: () => submitAttempt(accessToken, courseId, assessmentId, attemptId),
  };
}
