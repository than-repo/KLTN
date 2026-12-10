import type {
  LearningFile,
  LearningLessonDetail,
  LearningLessonProgress,
} from "../types/learning-course";
import { getYoutubeEmbedUrl } from "../utils/media-url";
import {
  mediaTypeLabels,
  mediaTypeMarks,
  pickPrimaryFile,
} from "../utils/learning-course";
import { ResumableLessonVideo } from "./resumable-lesson-video";
import styles from "./learning-workspace.module.css";

type LessonContentViewerProps = {
  accessToken: string;
  courseId: string;
  lesson: LearningLessonDetail;
  progress: LearningLessonProgress | null;
};

export function LessonContentViewer({
  accessToken,
  courseId,
  lesson,
  progress,
}: LessonContentViewerProps) {
  const primaryFile = pickPrimaryFile(lesson.files);
  const isVisual =
    primaryFile?.type === "VIDEO" || primaryFile?.type === "IMAGE";

  return (
    <section aria-label="Lesson content" className={`panel ${styles.viewer}`}>
      {primaryFile && (
        <div className={styles.viewerToolbar}>
          <p>{mediaTypeLabels[primaryFile.type]}</p>
          <a
            className={styles.utilityButton}
            href={primaryFile.url}
            rel="noreferrer"
            target="_blank"
          >
            Open original file{" "}
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      )}

      <div className={isVisual ? styles.visualMedia : styles.resourceMedia}>
        <PrimaryFileViewer
          accessToken={accessToken}
          courseId={courseId}
          file={primaryFile}
          lesson={lesson}
          progress={progress}
        />
      </div>
    </section>
  );
}

function PrimaryFileViewer({
  accessToken,
  courseId,
  file,
  lesson,
  progress,
}: {
  accessToken: string;
  courseId: string;
  file: LearningFile | null;
  lesson: LearningLessonDetail;
  progress: LearningLessonProgress | null;
}) {
  const lessonTitle = lesson.title;
  if (!file) {
    return (
      <EmptyViewer
        message="This lesson does not have learning content yet."
        title={lessonTitle}
      />
    );
  }

  if (file.type === "VIDEO") {
    const youtubeEmbedUrl = getYoutubeEmbedUrl(file.url);

    if (youtubeEmbedUrl) {
      return (
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="block aspect-video w-full"
          referrerPolicy="strict-origin-when-cross-origin"
          src={youtubeEmbedUrl}
          title={lessonTitle}
        />
      );
    }

    return (
      <ResumableLessonVideo
        key={file.id + ":" + progress?.mediaVersion}
        accessToken={accessToken}
        courseId={courseId}
        file={file}
        lessonId={lesson.id}
        progress={progress}
      />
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
          src={file.url}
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
          src={file.url}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl px-4 py-10 text-center">
      <MediaMark file={file} />
      <h2 className="mt-4 break-words text-2xl font-semibold leading-tight">
        {lessonTitle}
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        Open this {mediaTypeLabels[file.type].toLowerCase()} in a new tab to
        continue the lesson.
      </p>
      <a
        className={`mt-6 ${styles.utilityButton}`}
        href={file.url}
        rel="noreferrer"
        target="_blank"
      >
        Open resource <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  );
}

function EmptyViewer({ message, title }: { message: string; title: string }) {
  return (
    <div className="w-full max-w-xl px-4 py-10 text-center">
      <h2 className="mt-4 break-words text-2xl font-semibold leading-tight">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        {message}
      </p>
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
