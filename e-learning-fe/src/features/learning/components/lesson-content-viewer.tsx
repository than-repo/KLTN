import { Download, ExternalLink, FileText, FolderOpen } from "lucide-react";
import { useRef } from "react";

import {
  isLocalLessonMediaUrl,
  resolveLessonMediaUrl,
} from "@/lib/api/lesson-media-url";
import type {
  LearningFile,
  LearningLessonDetail,
  LearningLessonProgress,
} from "../types/learning-course";
import { getYoutubeEmbedUrl } from "../utils/media-url";
import { mediaTypeLabels, mediaTypeMarks } from "../utils/learning-course";
import { EmbeddedLessonVideo } from "./learning-space/lesson-video-frame";
import { LessonVideoPlayer } from "./learning-space/lesson-video-player";
import { ResumableLessonVideo } from "./resumable-lesson-video";
import styles from "./learning-workspace.module.css";

type LessonContentViewerProps = {
  file: LearningFile | null;
  lesson: LearningLessonDetail;
} & (
  | { preview: true }
  | {
      preview?: false;
      accessToken: string;
      courseId: string;
      progress: LearningLessonProgress | null;
    }
);

export function LessonContentViewer(props: LessonContentViewerProps) {
  const { file, lesson } = props;
  const previewVideo = useRef<HTMLVideoElement>(null);
  if (file?.type === "VIDEO") {
    const embedUrl = getYoutubeEmbedUrl(file.url);
    if (embedUrl) {
      return (
        <EmbeddedLessonVideo
          embedUrl={embedUrl}
          originalUrl={resolveLessonMediaUrl(file.url)}
          title={lesson.title}
        />
      );
    }
    if (props.preview) {
      return (
        <LessonVideoPlayer
          crossOrigin={
            isLocalLessonMediaUrl(file.url) ? "anonymous" : undefined
          }
          src={resolveLessonMediaUrl(file.url)}
          title={lesson.title}
          videoRef={previewVideo}
        />
      );
    }
    const { accessToken, courseId, progress } = props;
    return (
      <ResumableLessonVideo
        key={file.id + ":" + progress?.mediaVersion}
        accessToken={accessToken}
        courseId={courseId}
        file={file}
        lessonId={lesson.id}
        progress={progress}
        title={lesson.title}
      />
    );
  }

  const showsInline = file?.type === "IMAGE" || file?.type === "AUDIO";

  return (
    <section aria-label="Lesson content" className={styles.viewer}>
      <div className={styles.resourceMedia}>
        <PrimaryFileViewer file={file} lessonTitle={lesson.title} />
      </div>
      {showsInline && (
        <div className={styles.viewerToolbar}>
          <a
            className={styles.textLink}
            href={resolveLessonMediaUrl(file.url)}
            rel="noreferrer"
            target="_blank"
          >
            Open original file <ExternalLink aria-hidden="true" size={14} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      )}
    </section>
  );
}

function PrimaryFileViewer({
  file,
  lessonTitle,
}: {
  file: LearningFile | null;
  lessonTitle: string;
}) {
  if (!file) {
    return (
      <p className={styles.viewerEmpty}>
        <FolderOpen aria-hidden="true" size={20} /> No learning files have been
        added to this lesson.
      </p>
    );
  }

  if (file.type === "AUDIO") {
    return (
      <div className="w-full max-w-2xl px-4 py-10 text-center">
        <MediaMark file={file} />
        <h2 className="mt-4 break-words text-2xl font-semibold leading-tight">
          {lessonTitle}
        </h2>
        <audio
          aria-label={lessonTitle}
          className="mt-6 w-full"
          controls
          src={resolveLessonMediaUrl(file.url)}
        />
      </div>
    );
  }

  if (file.type === "IMAGE") {
    return (
      <div className="w-full p-3">
        {/* Learning media may come from private or unconfigured origins. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={lessonTitle}
          className="mx-auto max-h-[70vh] w-auto rounded-md object-contain"
          src={resolveLessonMediaUrl(file.url)}
        />
      </div>
    );
  }

  const downloadsFile =
    file.type === "DOCUMENT" && isLocalLessonMediaUrl(file.url);
  return (
    <div className="w-full max-w-xl px-4 py-10 text-center">
      <FileText aria-hidden="true" className={styles.fileIcon} size={24} />
      <p className="mt-4 text-lg font-semibold">{mediaTypeLabels[file.type]}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {downloadsFile
          ? "Download this document to continue the lesson."
          : `Open this ${mediaTypeLabels[file.type].toLowerCase()} in a new tab to continue the lesson.`}
      </p>
      <a
        className={`mt-6 ${styles.utilityButton}`}
        href={resolveLessonMediaUrl(file.url)}
        rel="noreferrer"
        target={downloadsFile ? undefined : "_blank"}
      >
        {downloadsFile ? (
          <Download aria-hidden="true" size={16} />
        ) : (
          <ExternalLink aria-hidden="true" size={16} />
        )}
        {downloadsFile ? "Download resource" : "Open resource"}
        {!downloadsFile && (
          <span className="sr-only"> (opens in a new tab)</span>
        )}
      </a>
    </div>
  );
}

function MediaMark({ file }: { file: LearningFile }) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto grid size-14 place-items-center rounded-lg border border-border bg-muted text-sm font-semibold text-primary"
    >
      {mediaTypeMarks[file.type]}
    </div>
  );
}
