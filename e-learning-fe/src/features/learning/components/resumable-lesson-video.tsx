"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import {
  isLocalLessonMediaUrl,
  resolveLessonMediaUrl,
} from "@/lib/api/lesson-media-url";
import {
  getLearningLessonProgress,
  saveLearningPlayback,
} from "../api/learning-progress-api";
import type {
  LearningFile,
  LearningLessonProgress,
} from "../types/learning-course";

const CHECKPOINT_INTERVAL_MS = 15_000;

export function ResumableLessonVideo({
  accessToken,
  courseId,
  file,
  lessonId,
  progress,
}: {
  accessToken: string;
  courseId: string;
  file: LearningFile;
  lessonId: string;
  progress: LearningLessonProgress | null;
}) {
  const savedPosition =
    progress?.playback?.mediaId === file.id &&
    progress.playback.mediaVersion === progress.mediaVersion
      ? progress.playback.positionSeconds
      : 0;
  const videoRef = useRef<HTMLVideoElement>(null);
  const ready = useRef(false);
  const mounted = useRef(false);
  const revision = useRef(progress?.playbackRevision ?? 0);
  const saved = useRef(savedPosition);
  const lastAttempt = useRef(0);
  const pending = useRef<number | undefined>(undefined);
  const writing = useRef(false);
  const [message, setMessage] = useState<string>();
  const [playbackError, setPlaybackError] = useState(false);
  const mediaId = file.id;
  const mediaVersion = progress?.mediaVersion;

  const flush = useCallback(
    async function flushCheckpoint() {
      if (!mediaVersion || writing.current || pending.current === undefined)
        return;
      const positionSeconds = pending.current;
      pending.current = undefined;
      if (positionSeconds === saved.current) return;

      writing.current = true;
      lastAttempt.current = Date.now();
      try {
        const result = await saveLearningPlayback(
          courseId,
          lessonId,
          accessToken,
          {
            mediaId,
            mediaVersion,
            positionSeconds,
            expectedRevision: revision.current,
          },
        );
        revision.current = result.revision;
        saved.current = result.positionSeconds;
        if (mounted.current) setMessage(undefined);
      } catch (error) {
        pending.current = undefined;
        if (!mounted.current) return;
        if (error instanceof ApiError && error.statusCode === 409) {
          try {
            const fresh = await getLearningLessonProgress(
              courseId,
              lessonId,
              accessToken,
              mediaId,
            );
            revision.current = fresh.playbackRevision;
            if (
              fresh.playback?.mediaId === mediaId &&
              fresh.playback.mediaVersion === mediaVersion
            ) {
              saved.current = fresh.playback.positionSeconds;
            }
          } catch {
            // A later checkpoint can retry when the connection returns.
          }
          pending.current = undefined;
          if (mounted.current)
            setMessage(
              "Your saved position changed. Reload to resume from the latest checkpoint.",
            );
        } else {
          setMessage(
            "Could not save the video position. Keep watching or pause to retry.",
          );
        }
      } finally {
        writing.current = false;
        if (pending.current !== undefined) void flushCheckpoint();
      }
    },
    [accessToken, courseId, lessonId, mediaId, mediaVersion],
  );

  const checkpoint = useCallback(
    (video: HTMLVideoElement) => {
      if (!ready.current || !Number.isFinite(video.currentTime)) return;
      pending.current = Math.floor(video.currentTime);
      void flush();
    },
    [flush],
  );

  useEffect(() => {
    mounted.current = true;
    const video = videoRef.current;
    const saveBeforeLeaving = () => {
      if (video) checkpoint(video);
    };
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") saveBeforeLeaving();
    };
    window.addEventListener("pagehide", saveBeforeLeaving);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", saveBeforeLeaving);
      document.removeEventListener("visibilitychange", saveWhenHidden);
      saveBeforeLeaving();
    };
  }, [checkpoint]);

  return (
    <div className="w-full">
      <video
        className="h-full max-h-[70vh] w-full bg-black"
        controls
        crossOrigin={
          isLocalLessonMediaUrl(file.url) ? "use-credentials" : undefined
        }
        playsInline
        preload="metadata"
        ref={videoRef}
        src={resolveLessonMediaUrl(file.url)}
        onError={() => setPlaybackError(true)}
        onLoadedMetadata={({ currentTarget: video }) => {
          setPlaybackError(false);
          if (savedPosition > 0 && Number.isFinite(video.duration)) {
            video.currentTime = Math.min(savedPosition, video.duration);
          }
          lastAttempt.current = Date.now();
          ready.current = true;
        }}
        onTimeUpdate={({ currentTarget: video }) => {
          if (
            !video.paused &&
            Date.now() - lastAttempt.current >= CHECKPOINT_INTERVAL_MS
          ) {
            checkpoint(video);
          }
        }}
        onPause={({ currentTarget }) => checkpoint(currentTarget)}
        onSeeked={({ currentTarget }) => checkpoint(currentTarget)}
        onEnded={({ currentTarget }) => checkpoint(currentTarget)}
      >
        Your browser does not support the video element.
      </video>
      {playbackError ? (
        <p className="px-3 py-2 text-sm" role="alert">
          Could not load the video. Try reopening the lesson.
        </p>
      ) : null}
      {message && (
        <p className="px-3 py-2 text-sm" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
