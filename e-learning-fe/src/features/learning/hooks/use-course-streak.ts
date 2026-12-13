"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import {
  getCourseStreak,
  recordStudyHeartbeat,
  type CourseStreak,
  type StudyHeartbeat,
} from "../api/adaptive-learning-api";

const HEARTBEAT_INTERVAL_MS = 15_000;

type StudySession = {
  cursor?: string;
  timer?: number;
  blocked?: boolean;
  inFlight?: boolean;
};

export function useCourseStreak(
  courseId: string,
  accessToken: string,
  lessonId?: string,
) {
  const [summary, setSummary] = useState<CourseStreak | null>();
  const [progress, setProgress] = useState<StudyHeartbeat>();
  const [refresh, setRefresh] = useState(0);
  const previousProgress = useRef<StudyHeartbeat | undefined>(undefined);
  const requests = useRef(Promise.resolve());
  const mounted = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void getCourseStreak(courseId, accessToken, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setSummary(result);
      },
      () => {
        if (!controller.signal.aborted) setSummary(null);
      },
    );
    return () => controller.abort();
  }, [courseId, accessToken, refresh]);

  useEffect(() => {
    mounted.current = true;
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible")
        setRefresh((version) => version + 1);
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("pageshow", refreshWhenVisible);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("pageshow", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (!lessonId) return;
    const materialLessonId = lessonId;
    let session: StudySession | undefined;

    function sendHeartbeat(current: StudySession, last = false) {
      requests.current = requests.current.then(async () => {
        if (
          current.blocked ||
          (last
            ? !current.cursor
            : session !== current || document.visibilityState !== "visible")
        )
          return;

        current.inFlight = true;
        try {
          const heartbeat = await recordStudyHeartbeat(
            courseId,
            materialLessonId,
            accessToken,
            current.cursor,
            last,
          );
          current.cursor = heartbeat.cursor;
          if (mounted.current) {
            const previous = previousProgress.current;
            previousProgress.current = heartbeat;
            setProgress(heartbeat);
            if (
              (previous && previous.activityDate !== heartbeat.activityDate) ||
              (heartbeat.goalReached && !previous?.goalReached)
            ) {
              setRefresh((version) => version + 1);
            }
          }
        } catch (error) {
          current.cursor = undefined;
          current.blocked =
            error instanceof ApiError &&
            [401, 403, 404, 409].includes(error.statusCode);
        } finally {
          current.inFlight = false;
        }

        if (!last && session === current && !current.blocked) {
          current.timer = window.setTimeout(
            () => sendHeartbeat(current),
            HEARTBEAT_INTERVAL_MS,
          );
        }
      });
    }

    function stop() {
      if (!session) return;
      const current = session;
      session = undefined;
      window.clearTimeout(current.timer);
      if (current.cursor && !current.inFlight) sendHeartbeat(current, true);
    }

    function syncVisibility() {
      if (document.visibilityState !== "visible") {
        stop();
      } else if (!session) {
        session = {};
        sendHeartbeat(session);
      }
    }

    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", syncVisibility);
    syncVisibility();

    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", syncVisibility);
      stop();
    };
  }, [courseId, lessonId, accessToken]);

  function retryStreak() {
    setSummary(undefined);
    setRefresh((version) => version + 1);
  }

  const streak =
    summary && progress && progress.activityDate >= summary.activityDate
      ? {
          ...summary,
          todaySeconds:
            progress.activityDate === summary.activityDate
              ? Math.max(summary.todaySeconds, progress.todaySeconds)
              : progress.todaySeconds,
        }
      : summary;

  return { retryStreak, streak };
}
